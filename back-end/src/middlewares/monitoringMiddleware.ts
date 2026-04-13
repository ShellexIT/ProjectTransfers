import { Request, Response, NextFunction } from 'express';
import logger from '../config/logger.config';
import { randomBytes } from 'node:crypto';

const SLOW_REQUEST_THRESHOLD_MS = 1000;

declare module 'express' {
  interface Request {
    startTime?: number;
    requestId?: string;
    user?: {
      id?: string;
      email?: string;
      role?: string;
    };
  }
}

/**
 * Request monitoring middleware that logs incoming requests and outgoing responses
 * Uses cryptographically secure random IDs for request tracking
 */
export const requestMonitoringMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // Generate cryptographically secure request ID using crypto.randomBytes
  req.requestId = `${Date.now()}-${randomBytes(6).toString('hex')}`;
  req.startTime = Date.now();

  // Addressing feedback: 
  // Extract user context from session or req.user
  const sessionUser = req.session?.user;
  const userId = sessionUser?.id || req.user?.id || null;
  const userEmail = sessionUser?.email || req.user?.email || null;
  const userRole = sessionUser?.role || req.user?.role || null;

  logger.http('Incoming request', {
    requestId: req.requestId,
    userId,
    userEmail,
    userRole,
    method: req.method,
    url: req.url,
    path: req.path,
    ip: req.ip || req.socket.remoteAddress,
    userAgent: req.get('user-agent'),
    query: req.query,
    body: sanitizeBody(req.body),
    headers: sanitizeHeaders(req.headers),
  });

  const originalSend = res.send;
  res.send = function (data: any): Response {
    const duration = Date.now() - (req.startTime || Date.now());

    logger.http('Outgoing response', {
      requestId: req.requestId,
      userId,
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      contentLength: res.get('content-length'),
    });

    if (duration > SLOW_REQUEST_THRESHOLD_MS) {
      logger.warn('Slow request detected', {
        requestId: req.requestId,
        userId,
        method: req.method,
        url: req.url,
        duration: `${duration}ms`,
      });
    }

    return originalSend.call(this, data);
  };

  next();
};

/**
 * Log database queries with performance tracking
 * @param query - SQL query string
 * @param params - Query parameters
 * @param duration - Query execution time in milliseconds
 * @param userId - Optional user ID for tracking
 */
export const logDatabaseQuery = (
  query: string,
  params?: any[],
  duration?: number,
  userId?: string
) => {
  if (process.env.NODE_ENV === 'production' && process.env.LOG_DB_QUERIES !== 'true') {
    return;
  }

  const logData: any = {
    type: 'database_query',
    query: query.substring(0, 500),
    userId,
  };

  if (params && params.length > 0) {
    logData.params = sanitizeParams(params);
  }

  if (duration) {
    logData.duration = `${duration}ms`;

    if (duration > SLOW_REQUEST_THRESHOLD_MS) {
      logger.warn('Slow database query', logData);
      return;
    }
  }

  logger.debug('Database query executed', logData);
};

/**
 * Sanitize request body by redacting sensitive fields
 * @param body - Request body object
 * @returns Sanitized body with sensitive fields redacted
 */
function sanitizeBody(body: any): any {
  if (!body || typeof body !== 'object') return body;

  const sanitized = { ...body };
  const sensitiveFields = [
    'password',
    'confirmPassword',
    'newPassword',
    'currentPassword',
    'token',
    'secret',
    'apiKey',
    'creditCard',
    'ssn',
    'cvv',
    'pin',
  ];

  sensitiveFields.forEach((field) => {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  });

  return sanitized;
}

/**
 * Sanitize request headers by redacting sensitive values
 * @param headers - Request headers object
 * @returns Sanitized headers with sensitive values redacted
 */
function sanitizeHeaders(headers: any): any {
  const sanitized = { ...headers };
  const sensitiveHeaders = [
    'authorization',
    'cookie',
    'x-api-key',
    'x-auth-token',
    'x-csrf-token',
  ];

  sensitiveHeaders.forEach((header) => {
    if (sanitized[header]) {
      sanitized[header] = '[REDACTED]';
    }
  });

  return sanitized;
}

/**
 * Sanitize query parameters by truncating long strings
 * @param params - Array of query parameters
 * @returns Sanitized parameters with long strings truncated
 */
function sanitizeParams(params: any[]): any[] {
  return params.map((param) => {
    if (typeof param === 'string' && param.length > 100) {
      return param.substring(0, 100) + '...';
    }
    return param;
  });
}

/**
 * Log application-level events
 * @param event - Event name
 * @param level - Log level (info, warn, error)
 * @param metadata - Additional metadata to log
 */
export const logApplicationEvent = (
  event: string,
  level: 'info' | 'warn' | 'error' = 'info',
  metadata?: any
) => {
  logger[level](`Application event: ${event}`, {
    event,
    timestamp: new Date().toISOString(),
    ...metadata,
  });
};

/**
 * Log authentication-related events
 * @param action - Authentication action type
 * @param userId - Optional user ID
 * @param metadata - Additional metadata to log
 */
export const logAuthEvent = (
  action: 'login' | 'logout' | 'login_failed' | 'signup' | 'password_reset',
  userId?: string,
  metadata?: any
) => {
  const level = action === 'login_failed' ? 'warn' : 'info';

  logger[level](`Auth event: ${action}`, {
    action,
    userId,
    timestamp: new Date().toISOString(),
    ...metadata,
  });
};