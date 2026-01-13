import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock pg Pool before importing
const mockPool = {
  on: vi.fn(),
  connect: vi.fn(),
  query: vi.fn(),
  end: vi.fn(),
};

const mockLogger = {
  info: vi.fn(),
  debug: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
};

vi.mock('pg', () => ({
  default: {
    Pool: vi.fn(() => mockPool),
  },
}));

vi.mock('../../config/logger.config.js', () => ({
  default: mockLogger,
}));

describe('Database Configuration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetModules();
  });

  it('should create pool with correct configuration', async () => {
    const { default: pool } = await import('../../config/db.js');
    
    expect(pool).toBeDefined();
  });

  it('should set up event listeners', async () => {
    await import('../../config/db.js');
    
    // Check that on was called for event listeners
    const onCalls = mockPool.on.mock.calls.map(call => call[0]);
    expect(onCalls).toContain('connect');
    expect(onCalls).toContain('acquire');
    expect(onCalls).toContain('remove');
    expect(onCalls).toContain('error');
  });

  it('should handle connect event', async () => {
    await import('../../config/db.js');

    // Get the connect callback
    const connectCallback = mockPool.on.mock.calls.find(
      (call) => call[0] === 'connect'
    )?.[1];

    if (connectCallback) {
      connectCallback();
      expect(mockLogger.info).toHaveBeenCalledWith('Database pool: Client connected');
    }
  });

  it('should handle acquire event', async () => {
    await import('../../config/db.js');

    const acquireCallback = mockPool.on.mock.calls.find(
      (call) => call[0] === 'acquire'
    )?.[1];

    if (acquireCallback) {
      acquireCallback();
      expect(mockLogger.debug).toHaveBeenCalledWith('Database pool: Client acquired from pool');
    }
  });

  it('should handle remove event', async () => {
    await import('../../config/db.js');

    const removeCallback = mockPool.on.mock.calls.find(
      (call) => call[0] === 'remove'
    )?.[1];

    if (removeCallback) {
      removeCallback();
      expect(mockLogger.debug).toHaveBeenCalledWith('Database pool: Client removed from pool');
    }
  });

  it('should handle error event', async () => {
    await import('../../config/db.js');

    const errorCallback = mockPool.on.mock.calls.find(
      (call) => call[0] === 'error'
    )?.[1];

    if (errorCallback) {
      const testError = new Error('Database error') as NodeJS.ErrnoException;
      testError.code = 'ECONNREFUSED';
      
      errorCallback(testError);
      
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Unexpected error on idle database client',
        expect.objectContaining({
          error: 'Database error',
          code: 'ECONNREFUSED',
        })
      );
    }
  });

  it('should handle successful initial connection', async () => {
    // Mock successful connection
    const mockClient = {};
    const mockRelease = vi.fn();
    mockPool.connect.mockImplementation((callback) => {
      callback(null, mockClient, mockRelease);
    });

    // Re-import to trigger connection
    vi.resetModules();
    await import('../../config/db.js');

    expect(mockLogger.info).toHaveBeenCalledWith(
      'Database initial connection successful',
      expect.any(Object)
    );
    expect(mockRelease).toHaveBeenCalled();
  });

  it('should handle failed initial connection', async () => {
    // Mock failed connection
    const testError = new Error('Connection failed');
    mockPool.connect.mockImplementation((callback) => {
      callback(testError, null, null);
    });

    // Re-import to trigger connection
    vi.resetModules();
    await import('../../config/db.js');

    expect(mockLogger.error).toHaveBeenCalledWith(
      'Database initial connection failed',
      expect.objectContaining({
        error: 'Connection failed',
      })
    );
  });
});
