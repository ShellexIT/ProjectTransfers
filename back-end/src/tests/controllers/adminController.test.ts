import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Request, Response } from 'express';
import { AdminController } from '../../controllers/adminController';

const { mockAdminService, mockArchiveService } = vi.hoisted(() => ({
    mockAdminService: {
        getAllUsers: vi.fn(),
        updateUserRole: vi.fn(),
        getSystemStats: vi.fn(),
        getAllDocuments: vi.fn(),
        getTotalDocumentCount: vi.fn(),
        grantDocumentAccess: vi.fn(),
        revokeDocumentAccess: vi.fn(),
        getDocumentAccessList: vi.fn(),
        getDocumentOwner: vi.fn(),
        getDocumentForAdmin: vi.fn(),
        deleteDocumentForAdmin: vi.fn(),
        getUserRoleAuditLogs: vi.fn(),
    },
    mockArchiveService: {
        archiveDocument: vi.fn(),
        unarchiveDocument: vi.fn(),
    }
}));

vi.mock('../../container', () => ({
    container: {
        adminService: mockAdminService,
        archiveService: mockArchiveService,
    }
}));

import adminControllerInstance from '../../controllers/adminController';

describe('AdminController', () => {
    let req: Partial<Request>;
    let res: Partial<Response>;
    let jsonMock: ReturnType<typeof vi.fn>;
    let statusMock: ReturnType<typeof vi.fn>;
    let sendMock: ReturnType<typeof vi.fn>;
    let setHeaderMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();
        jsonMock = vi.fn();
        statusMock = vi.fn().mockReturnValue({ json: jsonMock });
        sendMock = vi.fn();
        setHeaderMock = vi.fn();

        req = { params: {}, body: {}, query: {} };
        res = { status: statusMock as any, send: sendMock as any, setHeader: setHeaderMock as any };
        vi.spyOn(console, 'error').mockImplementation(() => { });
    });

    describe('getAllUsers', () => {
        it('returns 200 with users', async () => {
            mockAdminService.getAllUsers.mockResolvedValueOnce([{ id: 1 }]);
            await adminControllerInstance.getAllUsers(req as Request, res as Response);

            expect(statusMock).toHaveBeenCalledWith(200);
            expect(jsonMock).toHaveBeenCalledWith({ success: true, count: 1, users: [{ id: 1 }] });
        });

        it('returns 500 on error', async () => {
            mockAdminService.getAllUsers.mockRejectedValueOnce(new Error('db error'));
            await adminControllerInstance.getAllUsers(req as Request, res as Response);

            expect(statusMock).toHaveBeenCalledWith(500);
            expect(jsonMock).toHaveBeenCalledWith({ error: 'Failed to fetch users', message: 'db error' });
        });
    });

    describe('updateUserRole', () => {
        it('returns 400 if user ID is invalid', async () => {
            req.params = { id: 'abc' };
            await adminControllerInstance.updateUserRole(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(400);
        });

        it('returns 400 if role is invalid', async () => {
            req.params = { id: '1' };
            req.body = { role: 'manager' }; // invalid role
            await adminControllerInstance.updateUserRole(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(400);
        });

        it('returns 200 on success', async () => {
            req.params = { id: '1' };
            req.body = { role: 'admin' };
            (req as any).userId = 99;
            mockAdminService.updateUserRole.mockResolvedValueOnce({ id: 1, email: 'a@A', username: 'a', role: 'admin' });

            await adminControllerInstance.updateUserRole(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(200);
            expect(jsonMock).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });

        it('returns 403 on self demotion', async () => {
            req.params = { id: '1' };
            req.body = { role: 'user' };
            mockAdminService.updateUserRole.mockRejectedValueOnce(new Error('Cannot demote yourself'));

            await adminControllerInstance.updateUserRole(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(403);
        });
    });

    describe('getSystemStats', () => {
        it('returns stats successfully', async () => {
            mockAdminService.getSystemStats.mockResolvedValueOnce({ totalUsers: 10 });
            await adminControllerInstance.getSystemStats(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(200);
            expect(jsonMock).toHaveBeenCalledWith({ success: true, stats: { totalUsers: 10 } });
        });
    });

    describe('getAllDocuments', () => {
        it('returns documents successfully', async () => {
            mockAdminService.getAllDocuments.mockResolvedValueOnce([{ id: 1 }]);
            mockAdminService.getTotalDocumentCount.mockResolvedValueOnce(1);

            await adminControllerInstance.getAllDocuments(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(200);
            expect(jsonMock).toHaveBeenCalledWith(expect.objectContaining({ success: true, documents: [{ id: 1 }] }));
        });
    });

    describe('grantDocumentAccess', () => {
        it('returns 400 for invalid doc ID', async () => {
            req.params = { id: 'abc' };
            await adminControllerInstance.grantDocumentAccess(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(400);
        });

        it('returns 400 for invalid userIds', async () => {
            req.params = { id: '10' };
            req.body = { userIds: [1, 'invalid'] };
            await adminControllerInstance.grantDocumentAccess(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(400);
        });

        it('returns 200 on success', async () => {
            req.params = { id: '10' };
            req.body = { userIds: [1, 2] };
            (req as any).userId = 99;
            mockAdminService.grantDocumentAccess.mockResolvedValueOnce(undefined);

            await adminControllerInstance.grantDocumentAccess(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(200);
            expect(jsonMock).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });

        it('returns 404 if not found', async () => {
            req.params = { id: '10' };
            req.body = { userIds: [1] };
            mockAdminService.grantDocumentAccess.mockRejectedValueOnce(new Error('Document not found'));

            await adminControllerInstance.grantDocumentAccess(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(404);
        });
    });

    describe('revokeDocumentAccess', () => {
        it('returns 200 on success', async () => {
            req.params = { id: '10' };
            req.body = { userId: 1 };
            mockAdminService.revokeDocumentAccess.mockResolvedValueOnce(undefined);

            await adminControllerInstance.revokeDocumentAccess(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(200);
        });
    });

    describe('getDocumentAccessList', () => {
        it('returns 200 on success', async () => {
            req.params = { id: '10' };
            mockAdminService.getDocumentAccessList.mockResolvedValueOnce([{ userId: 1 }]);

            await adminControllerInstance.getDocumentAccessList(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(200);
            expect(jsonMock).toHaveBeenCalledWith(expect.objectContaining({ success: true, accessList: [{ userId: 1 }] }));
        });
    });

    describe('downloadDocument', () => {
        it('returns 404 if no content', async () => {
            req.params = { id: '10' };
            mockAdminService.getDocumentForAdmin.mockResolvedValueOnce(null);

            await adminControllerInstance.downloadDocument(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(404);
        });

        it('downloads document successfully', async () => {
            req.params = { id: '10' };
            mockAdminService.getDocumentForAdmin.mockResolvedValueOnce({
                id: 10,
                documentName: 'test',
                mimeType: 'text/plain',
                fileContent: Buffer.from('hello')
            });

            await adminControllerInstance.downloadDocument(req as Request, res as Response);
            expect(setHeaderMock).toHaveBeenCalledWith('Content-Type', 'text/plain');
            expect(setHeaderMock).toHaveBeenCalledWith('Content-Disposition', 'attachment; filename="test.docx"');
            expect(sendMock).toHaveBeenCalledWith(expect.any(Buffer));
        });
    });

    describe('deleteDocument', () => {
        it('returns 404 if not found', async () => {
            req.params = { id: '10' };
            mockAdminService.deleteDocumentForAdmin.mockResolvedValueOnce(null);

            await adminControllerInstance.deleteDocument(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(404);
        });

        it('returns 200 on success', async () => {
            req.params = { id: '10' };
            mockAdminService.deleteDocumentForAdmin.mockResolvedValueOnce({ id: 10, documentName: 'test' });

            await adminControllerInstance.deleteDocument(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(200);
        });
    });

    describe('archiveDocument', () => {
        it('returns 404 if owner not found', async () => {
            req.params = { id: '10' };
            mockAdminService.getDocumentOwner.mockResolvedValueOnce(null);

            await adminControllerInstance.archiveDocument(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(404);
        });

        it('returns 200 on success', async () => {
            req.params = { id: '10' };
            req.body = { compress: true, compressionLevel: 6 };
            mockAdminService.getDocumentOwner.mockResolvedValueOnce(99);
            mockArchiveService.archiveDocument.mockResolvedValueOnce({ success: true });

            await adminControllerInstance.archiveDocument(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(200);
        });
    });

    describe('unarchiveDocument', () => {
        it('returns 200 on success', async () => {
            req.params = { id: '10' };
            mockAdminService.getDocumentOwner.mockResolvedValueOnce(99);
            mockArchiveService.unarchiveDocument.mockResolvedValueOnce({ success: true });

            await adminControllerInstance.unarchiveDocument(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(200);
        });
    });

    describe('getUserRoleAuditLogs', () => {
        it('returns 200 on success', async () => {
            req.query = { limit: '10', offset: '0' };
            mockAdminService.getUserRoleAuditLogs.mockResolvedValueOnce({
                logs: [{ id: 1 }],
                total: 10
            });

            await adminControllerInstance.getUserRoleAuditLogs(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(200);
            expect(jsonMock).toHaveBeenCalledWith(expect.objectContaining({
                success: true,
                logs: [{ id: 1 }],
                total: 10,
                pagination: { limit: 10, offset: 0, hasMore: true }
            }));
        });

        it('returns 500 on service error', async () => {
            mockAdminService.getUserRoleAuditLogs.mockRejectedValueOnce(new Error('db error'));

            await adminControllerInstance.getUserRoleAuditLogs(req as Request, res as Response);
            expect(statusMock).toHaveBeenCalledWith(500);
            expect(jsonMock).toHaveBeenCalledWith(expect.objectContaining({ error: 'Failed to fetch role audit logs' }));
        });
    });
});
