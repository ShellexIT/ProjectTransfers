import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Pool } from 'pg';
import { AdminService } from '../../services/adminService';

describe('AdminService', () => {
    let mockPool: any;
    let mockClient: any;
    let adminService: AdminService;

    beforeEach(() => {
        mockClient = {
            query: vi.fn(),
            release: vi.fn(),
        };
        mockPool = {
            query: vi.fn(),
            connect: vi.fn().mockResolvedValue(mockClient)
        };
        adminService = new AdminService(mockPool as unknown as Pool);
    });

    describe('getAllUsers', () => {
        it('returns mapped users successfully', async () => {
            mockPool.query.mockResolvedValueOnce({
                rows: [
                    {
                        id: 1,
                        email: 'test@example.com',
                        username: 'test',
                        email_verified: true,
                        auth_provider: 'local',
                        role: 'user',
                        document_count: '2',
                        last_document_created: new Date('2023-01-01')
                    }
                ]
            });

            const users = await adminService.getAllUsers();
            expect(users).toHaveLength(1);
            expect(users[0]).toMatchObject({
                id: 1,
                email: 'test@example.com',
                username: 'test',
                emailVerified: true,
                authProvider: 'local',
                role: 'user',
                documentCount: 2,
            });
            expect(mockPool.query).toHaveBeenCalledTimes(1);
            expect(mockPool.query).toHaveBeenCalledWith(expect.stringContaining('SELECT'));
        });
    });

    describe('updateUserRole', () => {
        it('updates the user role and returns user', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ role: 'user' }] }); // old role
            mockClient.query.mockResolvedValueOnce({
                rowCount: 1,
                rows: [{ id: 1, email: 'test@example.com', username: 'test_u', role: 'admin' }]
            }); // update user
            mockClient.query.mockResolvedValueOnce({}); // audit log
            mockClient.query.mockResolvedValueOnce({}); // COMMIT

            const result = await adminService.updateUserRole(1, 'admin', 2);
            expect(result.id).toBe(1);
            expect(result.role).toBe('admin');
            
            expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
            expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE "user"'), ['admin', 1]);
            expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO "user_role_audit"'), [1, 'user', 'admin', 2]);
            expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
            expect(mockClient.release).toHaveBeenCalled();
        });

        it('throws error if user tries to demote themselves', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            await expect(adminService.updateUserRole(1, 'user', 1)).rejects.toThrow('Cannot demote yourself');
            expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
            expect(mockClient.release).toHaveBeenCalled();
        });

        it('throws error if user is not found', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rowCount: 0, rows: [] }); // old role
            await expect(adminService.updateUserRole(99, 'admin', 1)).rejects.toThrow('User not found');
            expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
            expect(mockClient.release).toHaveBeenCalled();
        });
    });

    describe('getSystemStats', () => {
        it('returns formatted system stats', async () => {
            mockPool.query.mockResolvedValueOnce({
                rows: [
                    {
                        total_users: '10',
                        admin_users: '2',
                        regular_users: '8',
                        local_auth_users: '10',
                        azure_ad_users: '0',
                        total_documents: '50',
                        documents_today: '5',
                        documents_week: '15',
                        documents_month: '30'
                    }
                ]
            });

            const stats = await adminService.getSystemStats();
            expect(stats.totalUsers).toBe(10);
            expect(stats.adminUsers).toBe(2);
            expect(stats.totalDocuments).toBe(50);
            expect(stats.documentsCreatedToday).toBe(5);
        });
    });

    describe('getAllDocuments', () => {
        it('returns formatted documents with limits', async () => {
            mockPool.query.mockResolvedValueOnce({
                rows: [
                    {
                        id: 10,
                        name: 'doc one',
                        created_at: new Date('2023-01-01'),
                        is_archived: false,
                        user_id: 1,
                        owner_email: 'test@example.com',
                        owner_username: 'test'
                    }
                ]
            });

            const docs = await adminService.getAllDocuments(50, 0);
            expect(docs).toHaveLength(1);
            expect(docs[0].ownerEmail).toBe('test@example.com');
            expect(mockPool.query).toHaveBeenCalledWith(expect.any(String), [50, 0]);
        });
    });

    describe('getTotalDocumentCount', () => {
        it('returns total document count successfully', async () => {
            mockPool.query.mockResolvedValueOnce({
                rows: [{ count: '123' }]
            });

            const count = await adminService.getTotalDocumentCount();
            expect(count).toBe(123);
        });
    });

    describe('grantDocumentAccess', () => {
        it('grants access successfully', async () => {
            // document check
            mockPool.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 10 }] });
            // insert
            mockPool.query.mockResolvedValueOnce({ rowCount: 1, rows: [] });

            await adminService.grantDocumentAccess(10, [1, 2], 99);
            expect(mockPool.query).toHaveBeenCalledTimes(2);
            expect(mockPool.query).toHaveBeenNthCalledWith(2, expect.stringContaining('INSERT INTO'), [10, 99, 1, 10, 99, 2]);
        });

        it('throws error if document not found', async () => {
            mockPool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
            await expect(adminService.grantDocumentAccess(10, [1, 2], 99)).rejects.toThrow('Document not found');
        });
    });

    describe('revokeDocumentAccess', () => {
        it('revokes access successfully', async () => {
            mockPool.query.mockResolvedValueOnce({ rowCount: 1 });
            await adminService.revokeDocumentAccess(10, 1);
            expect(mockPool.query).toHaveBeenCalledWith(expect.stringContaining('DELETE'), [10, 1]);
        });
    });

    describe('getDocumentAccessList', () => {
        it('returns document access list', async () => {
            mockPool.query.mockResolvedValueOnce({
                rows: [
                    {
                        id: 1,
                        user_id: 2,
                        granted_by: 99,
                        granted_at: new Date(),
                        email: 'user@example.com',
                        username: 'user',
                        granted_by_username: 'admin'
                    }
                ]
            });

            const list = await adminService.getDocumentAccessList(10);
            expect(list).toHaveLength(1);
            expect(list[0].userEmail).toBe('user@example.com');
            expect(mockPool.query).toHaveBeenCalledWith(expect.any(String), [10]);
        });
    });

    describe('getDocumentOwner', () => {
        it('returns owner id if found', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [{ user_id: 10 }] });
            const owner = await adminService.getDocumentOwner(5);
            expect(owner).toBe(10);
        });

        it('returns null if not found', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [] });
            const owner = await adminService.getDocumentOwner(5);
            expect(owner).toBeNull();
        });
    });

    describe('getDocumentForAdmin', () => {
        it('returns document if found', async () => {
            mockPool.query.mockResolvedValueOnce({
                rows: [{ id: 1, document_name: 'test.docx', mime_type: 'app/docx', file_content: Buffer.from('hi'), is_compressed: false }]
            });

            const doc = await adminService.getDocumentForAdmin(1);
            expect(doc?.id).toBe(1);
            expect(doc?.documentName).toBe('test.docx');
        });

        it('returns null if not found', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [] });
            const doc = await adminService.getDocumentForAdmin(1);
            expect(doc).toBeNull();
        });
    });

    describe('deleteDocumentForAdmin', () => {
        it('returns deleted item if successful', async () => {
            mockPool.query.mockResolvedValueOnce({
                rows: [{ id: 1, document_name: 'test.docx' }]
            });

            const result = await adminService.deleteDocumentForAdmin(1);
            expect(result?.id).toBe(1);
            expect(result?.documentName).toBe('test.docx');
        });

        it('returns null if not found', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [] });
            const result = await adminService.deleteDocumentForAdmin(1);
            expect(result).toBeNull();
        });
    });

    describe('getUserRoleAuditLogs', () => {
        it('returns mapped logs successfully', async () => {
            mockPool.query
                .mockResolvedValueOnce({
                    rows: [
                        {
                            id: 1,
                            user_id: 10,
                            user_email: 'target@example.com',
                            user_username: 'target',
                            old_role: 'user',
                            new_role: 'admin',
                            changed_by: 99,
                            changed_by_email: 'admin@example.com',
                            changed_by_username: 'admin',
                            changed_at: '2023-01-01T00:00:00Z'
                        }
                    ]
                })
                .mockResolvedValueOnce({
                    rows: [{ count: '1' }]
                });

            const result = await adminService.getUserRoleAuditLogs(50, 0);
            expect(result.logs).toHaveLength(1);
            expect(result.total).toBe(1);
            expect(result.logs[0].oldRole).toBe('user');
            expect(result.logs[0].newRole).toBe('admin');
        });
    });
});
