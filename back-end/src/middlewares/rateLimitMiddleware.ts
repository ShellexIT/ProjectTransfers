import { RateLimiterMemory } from 'rate-limiter-flexible';
import { Request, Response, NextFunction } from 'express';

// Login rate limiter
const loginLimiter = new RateLimiterMemory({
  points: 10000, // temporarily disabled for testing
  duration: 10 * 60,
});

export const loginRateLimiter = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await loginLimiter.consume(req.ip || 'unknown');
    next();
  } catch {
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
    res.status(429).json({
      error: "Too many password reset requests. Please try again in 30 minutes."
    });
  }
};