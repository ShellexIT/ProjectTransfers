import { describe, it, expect, vi, beforeEach, Mock } from 'vitest';
import { Request, Response, NextFunction } from 'express';

type FindByIdFn = (id: number) => Promise<any | null>;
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
        userRepository: { findById: vi.fn() as findByIdMock },
    }
}));

import { adminMiddleware } from '../../middlewares/adminMiddleware';
import { container } from '../../container';

describe('adminMiddleware', () => {
    let req: Partial<Request>;
    let res: Partial<Response>;
    let next: NextFunction;
    let jsonMock: ReturnType<typeof vi.fn>;
    let statusMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();
        jsonMock = vi.fn();
        statusMock = vi.fn().mockReturnValue({ json: jsonMock });
        req = {};
        res = { status: statusMock as any };
        next = vi.fn();
    });

    it('returns 401 when userId is missing', async () => {
        await adminMiddleware(req as Request, res as Response, next);

        expect(statusMock).toHaveBeenCalledWith(401);
        expect(jsonMock).toHaveBeenCalledWith({ error: 'Not authenticated' });
        expect(next).not.toHaveBeenCalled();
    });

    it('returns 401 when user is not found in database', async () => {
        (req as any).userId = 1;
        (container.userRepository.findById as findByIdMock).mockResolvedValue(null);

        await adminMiddleware(req as Request, res as Response, next);

        expect(statusMock).toHaveBeenCalledWith(401);
        expect(jsonMock).toHaveBeenCalledWith({ error: 'User not found' });
        expect(next).not.toHaveBeenCalled();
    });

    it('returns 403 when user is not admin', async () => {
        (req as any).userId = 1;
        (container.userRepository.findById as findByIdMock).mockResolvedValue({
            id: 1,
            email: 'user@example.com',
            role: 'user'
        });

        await adminMiddleware(req as Request, res as Response, next);

        expect(statusMock).toHaveBeenCalledWith(403);
        expect(jsonMock).toHaveBeenCalledWith({
            error: 'Access denied. Admin privileges required.',
            requiredRole: 'admin or superadmin',
            userRole: 'user'
        });
        expect(next).not.toHaveBeenCalled();
    });

    it('calls next() and attaches user object when user is admin', async () => {
        (req as any).userId = 2;
        const userMock = {
            id: 2,
            email: 'admin@example.com',
            role: 'admin'
        };
        (container.userRepository.findById as findByIdMock).mockResolvedValue(userMock);

        await adminMiddleware(req as Request, res as Response, next);

        expect((req as any).user).toEqual(userMock);
        expect(next).toHaveBeenCalled();
        expect(statusMock).not.toHaveBeenCalled();
    });

    it('returns 500 on repository error', async () => {
        (req as any).userId = 1;
        const error = new Error('Database error');
        (container.userRepository.findById as findByIdMock).mockRejectedValue(error);

        await adminMiddleware(req as Request, res as Response, next);

        expect(statusMock).toHaveBeenCalledWith(500);
        expect(jsonMock).toHaveBeenCalledWith({ error: 'Internal Server Error' });
        expect(next).not.toHaveBeenCalled();
    });
});
