import { describe, it, expect, vi, beforeEach, Mock } from 'vitest';
import { Request, Response, NextFunction } from 'express';


type FindByIdFn = (id: string) => Promise<SessionEntity | null>;
type findByIdMock = Mock<FindByIdFn>;

vi.mock('../../config/logger.config', () => ({
  default: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    http: vi.fn()
  }
}));

vi.mock('../../container', () => ({
  container: {
    sessionRepository: { findById: vi.fn() as findByIdMock },
    userRepository: { findById: vi.fn() },
    systemSettingsService: { getSetting: vi.fn() },
  }
}));

vi.mock('../../services/sessionService', () => ({
  clearSessionCookie: vi.fn(),
}));

import { authMiddleware } from '../../middlewares/authMiddleware';
import { container } from '../../container';
import { clearSessionCookie } from '../../services/sessionService';

// type for the mocked functions
type SessionEntity = {
  id: string;
  userId: string;
  expiresAt: number;
};




describe('authMiddleware', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;
  let jsonMock: ReturnType<typeof vi.fn>;
  let statusMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    jsonMock = vi.fn();
    statusMock = vi.fn().mockReturnValue({ json: jsonMock });
    req = { cookies: {} };
    res = { status: statusMock };
    next = vi.fn();
  });

  it('returns 401 when session token is missing', async () => {
    await authMiddleware(req as Request, res as Response, next);

    expect(statusMock).toHaveBeenCalledWith(401);
    expect(jsonMock).toHaveBeenCalledWith({ error: 'Not authenticated: Missing session token' });
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when session is invalid', async () => {
    req.cookies = { session: 'invalid-token' };
    (container.sessionRepository.findById as findByIdMock).mockResolvedValue(null);

    await authMiddleware(req as Request, res as Response, next);

    expect(statusMock).toHaveBeenCalledWith(401);
    expect(jsonMock).toHaveBeenCalledWith({ error: 'Invalid session' });
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when session is expired', async () => {
    const now = Math.floor(Date.now() / 1000);
    req.cookies = { session: 'token' };
    (container.sessionRepository.findById as findByIdMock).mockResolvedValue({
      id: 'session-id',
      userId: 'user-id',
      expiresAt: now - 3600,
    });

    await authMiddleware(req as Request, res as Response, next);

    expect(statusMock).toHaveBeenCalledWith(401);
    expect(jsonMock).toHaveBeenCalledWith({ error: 'Session expired' });
    expect(clearSessionCookie).toHaveBeenCalledWith(res);
    expect(next).not.toHaveBeenCalled();
  });

  it('calls next() and attaches session data when session is valid', async () => {
    const now = Math.floor(Date.now() / 1000);
    req.cookies = { session: 'valid-token' };
    (container.sessionRepository.findById as findByIdMock).mockResolvedValue({
      id: 'session-123',
      userId: 'user-456',
      expiresAt: now + 3600,
    });
    (container.userRepository.findById as any).mockResolvedValue({
      id: 'user-456',
      email: 'test@example.com',
      role: 'user',
    });
    (container.systemSettingsService.getSetting as any).mockResolvedValue(null);

    await authMiddleware(req as Request, res as Response, next);

    expect((req as any).sessionId).toBe('session-123');
    expect((req as any).userId).toBe('user-456');
    expect(next).toHaveBeenCalled();
    expect(statusMock).not.toHaveBeenCalled();
  });

  it('returns 500 on repository error', async () => {
    req.cookies = { session: 'token' };
    const error = new Error('Database error');
    (container.sessionRepository.findById as findByIdMock).mockRejectedValue(error);

    await authMiddleware(req as Request, res as Response, next);

    expect(statusMock).toHaveBeenCalledWith(500);
    expect(jsonMock).toHaveBeenCalledWith({ error: 'Internal Server Error' });
    expect(next).not.toHaveBeenCalled();
  });
});