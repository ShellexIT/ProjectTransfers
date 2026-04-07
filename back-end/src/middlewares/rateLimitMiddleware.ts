import { RateLimiterMemory } from 'rate-limiter-flexible';
import { Request, Response, NextFunction } from 'express';
import logger from '../config/logger.config';

// if request coming from sda-load-testing, has header 'x-load-testing' with value 'true', then skip rate limiting
function isLoadTesting(req: Request): boolean {
  return req.headers['x-load-testing'] === 'true' && process.env.NODE_ENV !== 'production';
}
// Login rate limiter
const loginLimiter = new RateLimiterMemory({
  points: 10000, // temporarily disabled for testing
  duration: 10 * 60,
});

export const loginRateLimiter = async (req: Request, res: Response, next: NextFunction) => {
  if (isLoadTesting(req)){ return next(); }
  try {
    await loginLimiter.consume(req.ip || 'unknown');
    next();
  } catch {
    logger.warn('Rate limit exceeded: login', {
      ip: req.ip || 'unknown',
      userAgent: req.get('user-agent'),
      email: req.body?.email,
      requestId: req.requestId,
    });
    res.status(429).json({
      error: "Too many login attempts. Please try again in 10 minutes."
    });
  }
};

// Register rate limiter
const registerLimiter = new RateLimiterMemory({
  points: 10000, // temporarily disabled for testing
  duration: 10 * 60,
});

export const registerRateLimiter = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await registerLimiter.consume(req.ip || 'unknown');
    next();
  } catch {
    logger.warn('Rate limit exceeded: register', {
      ip: req.ip || 'unknown',
      userAgent: req.get('user-agent'),
      email: req.body?.email,
      requestId: req.requestId,
    });
    res.status(429).json({
      error: "Too many registration attempts. Please try again in 10 minutes."
    });
  }
};

// Password reset rate limiter
const passwordResetLimiter = new RateLimiterMemory({
  points: 10000, // temporarily disabled for testing
  duration: 30 * 60,
});

export const passwordResetRateLimiter = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await passwordResetLimiter.consume(req.ip || 'unknown');
    next();
  } catch {
    logger.warn('Rate limit exceeded: password-reset', {
      ip: req.ip || 'unknown',
      userAgent: req.get('user-agent'),
      email: req.body?.email,
      requestId: req.requestId,
    });
    res.status(429).json({
      error: "Too many password reset requests. Please try again in 30 minutes."
    });
  }
};
