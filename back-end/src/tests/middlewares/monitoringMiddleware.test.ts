import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import {
  requestMonitoringMiddleware,
  logDatabaseQuery,
  logApplicationEvent,
  logAuthEvent,
} from '../../middlewares/monitoringMiddleware.js';
import logger from '../../config/logger.config.js';

// Mock logger
vi.mock('../../config/logger.config.js', () => ({
  default: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    http: vi.fn(),
  },
}));

describe('requestMonitoringMiddleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  let originalSend: any;

  beforeEach(() => {
    vi.clearAllMocks();

    originalSend = vi.fn().mockReturnThis();

    mockRequest = {
      method: 'GET',
      url: '/test',
      path: '/test',
      ip: '127.0.0.1',
      socket: {
        remoteAddress: '127.0.0.1',
      } as any,
      get: vi.fn((header: string) => {
        if (header === 'user-agent') return 'test-agent';
        return undefined;
      }) as unknown as Request['get'],
      query: { page: '1' },
      body: { data: 'test' },
      headers: { 'content-type': 'application/json' },
    };

    mockResponse = {
      send: originalSend,
      get: vi.fn((header: string) => {
        if (header === 'content-length') return '100';
        return undefined;
      }),
      statusCode: 200,
    };

    mockNext = vi.fn();
  });

  it('should add requestId and startTime to request', () => {
    requestMonitoringMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockRequest.requestId).toBeDefined();
    expect(mockRequest.startTime).toBeDefined();
    expect(typeof mockRequest.requestId).toBe('string');
    expect(typeof mockRequest.startTime).toBe('number');
  });

  it('should log incoming request', () => {
    requestMonitoringMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(logger.http).toHaveBeenCalledWith(
      'Incoming request',
      expect.objectContaining({
        requestId: expect.any(String),
        method: 'GET',
        url: '/test',
        path: '/test',
        ip: '127.0.0.1',
        userAgent: 'test-agent',
        query: { page: '1' },
        body: { data: 'test' },
      })
    );
  });

  it('should log incoming request with user information', () => {
    mockRequest.user = {
      id: 'user123',
      email: 'test@example.com',
      role: 'admin',
    };

    requestMonitoringMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(logger.http).toHaveBeenCalledWith(
      'Incoming request',
      expect.objectContaining({
        userId: 'user123',
        userEmail: 'test@example.com',
        userRole: 'admin',
      })
    );
  });

  it('should sanitize sensitive data in request body', () => {
    mockRequest.body = {
      username: 'john',
      password: 'secret123',
      confirmPassword: 'secret123',
      newPassword: 'newSecret456',
      currentPassword: 'oldSecret789',
      token: 'abc123',
    };

    requestMonitoringMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(logger.http).toHaveBeenCalledWith(
      'Incoming request',
      expect.objectContaining({
        body: {
          username: 'john',
          password: '[REDACTED]',
          confirmPassword: '[REDACTED]',
          newPassword: '[REDACTED]',
          currentPassword: '[REDACTED]',
          token: '[REDACTED]',
        },
      })
    );
  });

  it('should sanitize sensitive headers', () => {
    mockRequest.headers = {
      'content-type': 'application/json',
      'authorization': 'Bearer token123',
      'cookie': 'session=abc123',
    };

    requestMonitoringMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(logger.http).toHaveBeenCalledWith(
      'Incoming request',
      expect.objectContaining({
        headers: {
          'content-type': 'application/json',
          'authorization': '[REDACTED]',
          'cookie': '[REDACTED]',
        },
      })
    );
  });

  it('should wrap res.send and log outgoing response', () => {
    requestMonitoringMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    // Call the wrapped send method
    mockResponse.send!('response data');

    expect(logger.http).toHaveBeenCalledWith(
      'Outgoing response',
      expect.objectContaining({
        requestId: expect.any(String),
        method: 'GET',
        url: '/test',
        statusCode: 200,
        duration: expect.stringContaining('ms'),
        contentLength: '100',
      })
    );
  });

  it('should log warning for slow requests (>1000ms)', async () => {
    requestMonitoringMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    // Simulate slow request by modifying startTime
    mockRequest.startTime = Date.now() - 1500;

    // Call the wrapped send method
    mockResponse.send!('response data');

    expect(logger.warn).toHaveBeenCalledWith(
      'Slow request detected',
      expect.objectContaining({
        requestId: expect.any(String),
        method: 'GET',
        url: '/test',
        duration: expect.stringContaining('ms'),
      })
    );
  });

  it('should call next middleware', () => {
    requestMonitoringMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockNext).toHaveBeenCalled();
  });

  it('should handle request without user-agent', () => {
    mockRequest.get = vi.fn(() => undefined) as unknown as Request['get'];

    requestMonitoringMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(logger.http).toHaveBeenCalledWith(
      'Incoming request',
      expect.objectContaining({
        userAgent: undefined,
      })
    );
  });
});

describe('logDatabaseQuery', () => {
  const originalEnv = process.env.NODE_ENV;
  const originalLogDbQueries = process.env.LOG_DB_QUERIES;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    process.env.LOG_DB_QUERIES = originalLogDbQueries;
  });

  it('should log database query in development', () => {
    process.env.NODE_ENV = 'development';

    logDatabaseQuery('SELECT * FROM users', ['param1'], 50, 'user123');

    expect(logger.debug).toHaveBeenCalledWith(
      'Database query executed',
      expect.objectContaining({
        type: 'database_query',
        query: 'SELECT * FROM users',
        userId: 'user123',
        params: ['param1'],
        duration: '50ms',
      })
    );
  });

  it('should not log in production unless LOG_DB_QUERIES is true', () => {
    process.env.NODE_ENV = 'production';
    process.env.LOG_DB_QUERIES = 'false';

    logDatabaseQuery('SELECT * FROM users');

    expect(logger.debug).not.toHaveBeenCalled();
  });

  it('should log in production when LOG_DB_QUERIES is true', () => {
    process.env.NODE_ENV = 'production';
    process.env.LOG_DB_QUERIES = 'true';

    logDatabaseQuery('SELECT * FROM users', [], 50);

    expect(logger.debug).toHaveBeenCalled();
  });

  it('should log warning for slow queries (>1000ms)', () => {
    process.env.NODE_ENV = 'development';

    logDatabaseQuery('SELECT * FROM users', [], 1500, 'user123');

    expect(logger.warn).toHaveBeenCalledWith(
      'Slow database query',
      expect.objectContaining({
        type: 'database_query',
        query: 'SELECT * FROM users',
        duration: '1500ms',
      })
    );
    expect(logger.debug).not.toHaveBeenCalled();
  });

  it('should truncate long queries to 500 characters', () => {
    process.env.NODE_ENV = 'development';
    const longQuery = 'SELECT * FROM users WHERE ' + 'a'.repeat(600);

    logDatabaseQuery(longQuery);

    expect(logger.debug).toHaveBeenCalledWith(
      'Database query executed',
      expect.objectContaining({
        query: expect.stringMatching(/^.{500}$/),
      })
    );
  });

  it('should sanitize long parameters (>100 chars)', () => {
    process.env.NODE_ENV = 'development';
    const longParam = 'a'.repeat(150);

    logDatabaseQuery('SELECT * FROM users', [longParam, 'short'], 50);

    expect(logger.debug).toHaveBeenCalledWith(
      'Database query executed',
      expect.objectContaining({
        params: [
          expect.stringMatching(/^a{100}\.\.\.$/),
          'short',
        ],
      })
    );
  });

  it('should handle query without parameters', () => {
    process.env.NODE_ENV = 'development';

    logDatabaseQuery('SELECT * FROM users', undefined, 50);

    expect(logger.debug).toHaveBeenCalledWith(
      'Database query executed',
      expect.objectContaining({
        type: 'database_query',
        query: 'SELECT * FROM users',
        duration: '50ms',
      })
    );
  });
});

describe('logApplicationEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should log info level event by default', () => {
    logApplicationEvent('app_started', undefined, { port: 3000 });

    expect(logger.info).toHaveBeenCalledWith(
      'Application event: app_started',
      expect.objectContaining({
        event: 'app_started',
        timestamp: expect.any(String),
        port: 3000,
      })
    );
  });

  it('should log warn level event', () => {
    logApplicationEvent('rate_limit_exceeded', 'warn', { ip: '127.0.0.1' });

    expect(logger.warn).toHaveBeenCalledWith(
      'Application event: rate_limit_exceeded',
      expect.objectContaining({
        event: 'rate_limit_exceeded',
        timestamp: expect.any(String),
        ip: '127.0.0.1',
      })
    );
  });

  it('should log error level event', () => {
    logApplicationEvent('critical_error', 'error', { message: 'Database down' });

    expect(logger.error).toHaveBeenCalledWith(
      'Application event: critical_error',
      expect.objectContaining({
        event: 'critical_error',
        timestamp: expect.any(String),
        message: 'Database down',
      })
    );
  });

  it('should handle event without metadata', () => {
    logApplicationEvent('simple_event');

    expect(logger.info).toHaveBeenCalledWith(
      'Application event: simple_event',
      expect.objectContaining({
        event: 'simple_event',
        timestamp: expect.any(String),
      })
    );
  });
});

describe('logAuthEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should log login event as info', () => {
    logAuthEvent('login', 'user123', { ip: '127.0.0.1' });

    expect(logger.info).toHaveBeenCalledWith(
      'Auth event: login',
      expect.objectContaining({
        action: 'login',
        userId: 'user123',
        timestamp: expect.any(String),
        ip: '127.0.0.1',
      })
    );
  });

  it('should log logout event as info', () => {
    logAuthEvent('logout', 'user123');

    expect(logger.info).toHaveBeenCalledWith(
      'Auth event: logout',
      expect.objectContaining({
        action: 'logout',
        userId: 'user123',
        timestamp: expect.any(String),
      })
    );
  });

  it('should log login_failed event as warn', () => {
    logAuthEvent('login_failed', undefined, { email: 'test@example.com' });

    expect(logger.warn).toHaveBeenCalledWith(
      'Auth event: login_failed',
      expect.objectContaining({
        action: 'login_failed',
        timestamp: expect.any(String),
        email: 'test@example.com',
      })
    );
  });

  it('should log signup event as info', () => {
    logAuthEvent('signup', 'user456', { email: 'new@example.com' });

    expect(logger.info).toHaveBeenCalledWith(
      'Auth event: signup',
      expect.objectContaining({
        action: 'signup',
        userId: 'user456',
        timestamp: expect.any(String),
      })
    );
  });

  it('should log password_reset event as info', () => {
    logAuthEvent('password_reset', 'user789');

    expect(logger.info).toHaveBeenCalledWith(
      'Auth event: password_reset',
      expect.objectContaining({
        action: 'password_reset',
        userId: 'user789',
        timestamp: expect.any(String),
      })
    );
  });

  it('should handle auth event without userId', () => {
    logAuthEvent('login_failed');

    expect(logger.warn).toHaveBeenCalledWith(
      'Auth event: login_failed',
      expect.objectContaining({
        action: 'login_failed',
        userId: undefined,
        timestamp: expect.any(String),
      })
    );
  });
});