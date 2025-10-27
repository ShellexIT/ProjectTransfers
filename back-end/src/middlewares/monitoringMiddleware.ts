import { Request, Response, NextFunction } from 'express';
import logger from '../config/logger.config';

declare global {
  namespace Express {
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
}


export const requestMonitoringMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  req.requestId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  req.startTime = Date.now();

  const userId = req.user?.id || null;
  const userEmail = req.user?.email || null;
  const userRole = req.user?.role || null;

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

    if (duration > 1000) {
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


export const logDatabaseQuery = (query: string, params?: any[], duration?: number, userId?: string) => {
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
    
    if (duration > 1000) {
      logger.warn('Slow database query', logData);
      return;
    }
  }

  logger.debug('Database query executed', logData);
};


function sanitizeBody(body: any): any {
  if (!body || typeof body !== 'object') return body;

  const sanitized = { ...body };
  const sensitiveFields = [
    'password',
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


function sanitizeParams(params: any[]): any[] {
  return params.map((param) => {
    if (typeof param === 'string' && param.length > 100) {
      return param.substring(0, 100) + '...';
    }
    return param;
  });
}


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