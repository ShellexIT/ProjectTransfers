// controllers/adminController.ts
import { Request, Response } from "express";
import { container } from "../container";

export class AdminController {
    /**
     * Get all users in the system
     * GET /api/admin/users
     */
    async getAllUsers(req: Request, res: Response): Promise<void> {
        try {
            const users = await container.adminService.getAllUsers();

            res.status(200).json({
                success: true,
                count: users.length,
                users,
            });
        } catch (error) {
            console.error("Error in getAllUsers:", error);
            res.status(500).json({
                error: "Failed to fetch users",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Update a user's role
     * PATCH /api/admin/users/:id/role
     * Body: { role: 'admin' | 'user' }
     */
    async updateUserRole(req: Request, res: Response): Promise<void> {
        try {
            const userId = Number.parseInt(req.params.id, 10);
            const { role } = req.body;
            const adminId = (req as any).userId; // Set by authMiddleware

            // Validate userId
            if (Number.isNaN(userId)) {
                res.status(400).json({ error: "Invalid user ID" });
                return;
            }

            // Validate role
            if (!role || !["admin", "user", "superadmin"].includes(role)) {
                res.status(400).json({
                    error: "Invalid role",
                    message: 'Role must be either "admin", "user", or "superadmin"',
                });
                return;
            }

            const updatedUser = await container.adminService.updateUserRole(
                userId,
                role as "admin" | "user" | "superadmin",
                adminId
            );

            res.status(200).json({
                success: true,
                message: `User role updated to ${role}`,
                user: {
                    id: updatedUser.id,
                    email: updatedUser.email,
                    username: updatedUser.username,
                    role: updatedUser.role,
                },
            });
        } catch (error) {
            console.error("Error in updateUserRole:", error);

            if (
                error instanceof Error &&
                error.message.includes("Cannot demote yourself")
            ) {
                res.status(403).json({
                    error: "Forbidden",
                    message: error.message,
                });
                return;
            }

            if (error instanceof Error && error.message.includes("not found")) {
                res.status(404).json({
                    error: "User not found",
                    message: error.message,
                });
                return;
            }

            res.status(500).json({
                error: "Failed to update user role",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Get system statistics
     * GET /api/admin/stats
     */
    async getSystemStats(req: Request, res: Response): Promise<void> {
        try {
            const stats = await container.adminService.getSystemStats();

            res.status(200).json({
                success: true,
                stats,
            });
        } catch (error) {
            console.error("Error in getSystemStats:", error);
            res.status(500).json({
                error: "Failed to fetch system statistics",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Get all documents (admin view)
     * GET /api/admin/documents?limit=100&offset=0
     */
    async getAllDocuments(req: Request, res: Response): Promise<void> {
        try {
            const limit = Number.parseInt(req.query.limit as string, 10) || 100;
            const offset = Number.parseInt(req.query.offset as string, 10) || 0;

            const [documents, totalCount] = await Promise.all([
                container.adminService.getAllDocuments(limit, offset),
                container.adminService.getTotalDocumentCount(),
            ]);

            res.status(200).json({
                success: true,
                documents,
                pagination: {
                    limit,
                    offset,
                    total: totalCount,
                    hasMore: offset + limit < totalCount,
                },
            });
        } catch (error) {
            console.error("Error in getAllDocuments:", error);
            res.status(500).json({
                error: "Failed to fetch documents",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Grant document access to users
     * POST /api/admin/documents/:id/grant-access
     * Body: { userIds: number[] }
     */
    async grantDocumentAccess(req: Request, res: Response): Promise<void> {
        try {
            const documentId = Number.parseInt(req.params.id, 10);
            const { userIds } = req.body;
            const adminId = (req as any).userId;

            // Validate documentId
            if (Number.isNaN(documentId)) {
                res.status(400).json({ error: "Invalid document ID" });
                return;
            }

            // Validate userIds
            if (!Array.isArray(userIds) || userIds.length === 0) {
                res.status(400).json({
                    error: "Invalid request",
                    message: "userIds must be a non-empty array of user IDs",
                });
                return;
            }

            // Validate each userId is a number
            const invalidIds = userIds.filter((id) => typeof id !== "number");
            if (invalidIds.length > 0) {
                res.status(400).json({
                    error: "Invalid user IDs",
                    message: "All user IDs must be numbers",
                });
                return;
            }

            await container.adminService.grantDocumentAccess(
                documentId,
                userIds,
                adminId
            );

            res.status(200).json({
                success: true,
                message: `Access granted to ${userIds.length} user(s)`,
                documentId,
                userIds,
            });
        } catch (error) {
            console.error("Error in grantDocumentAccess:", error);

            if (error instanceof Error && error.message.includes("not found")) {
                res.status(404).json({
                    error: "Document not found",
                    message: error.message,
                });
                return;
            }

            res.status(500).json({
                error: "Failed to grant document access",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Revoke document access from a user
     * POST /api/admin/documents/:id/revoke-access
     * Body: { userId: number }
     */
    async revokeDocumentAccess(req: Request, res: Response): Promise<void> {
        try {
            const documentId = Number.parseInt(req.params.id, 10);
            const { userId } = req.body;

            // Validate documentId
            if (Number.isNaN(documentId)) {
                res.status(400).json({ error: "Invalid document ID" });
                return;
            }

            // Validate userId
            if (typeof userId !== "number") {
                res.status(400).json({
                    error: "Invalid request",
                    message: "userId must be a number",
                });
                return;
            }

            await container.adminService.revokeDocumentAccess(documentId, userId);

            res.status(200).json({
                success: true,
                message: "Access revoked successfully",
                documentId,
                userId,
            });
        } catch (error) {
            console.error("Error in revokeDocumentAccess:", error);
            res.status(500).json({
                error: "Failed to revoke document access",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Get document access list
     * GET /api/admin/documents/:id/access
     */
    async getDocumentAccessList(req: Request, res: Response): Promise<void> {
        try {
            const documentId = Number.parseInt(req.params.id, 10);

            // Validate documentId
            if (Number.isNaN(documentId)) {
                res.status(400).json({ error: "Invalid document ID" });
                return;
            }

            const accessList =
                await container.adminService.getDocumentAccessList(documentId);

            res.status(200).json({
                success: true,
                documentId,
                accessList,
                count: accessList.length,
            });
        } catch (error) {
            console.error("Error in getDocumentAccessList:", error);
            res.status(500).json({
                error: "Failed to fetch document access list",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Download a document (admin — no ownership check)
     * GET /api/admin/documents/:id/download
     */
    async downloadDocument(req: Request, res: Response): Promise<void> {
        try {
            const documentId = Number.parseInt(req.params.id, 10);

            if (Number.isNaN(documentId)) {
                res.status(400).json({ error: "Invalid document ID" });
                return;
            }

            const document = await container.adminService.getDocumentForAdmin(documentId);

            if (!document?.fileContent) {
                res.status(404).json({ error: "Document not found" });
                return;
            }

            const mimeTypeMap: Record<string, string> = {
                'text/csv': '.csv',
                'application/vnd.ms-excel': '.xls',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
                'application/msword': '.doc',
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx'
            };
            
            const ext = mimeTypeMap[document.mimeType] || '.docx';
            const filename = document.documentName.toLowerCase().endsWith(ext)
                ? document.documentName
                : `${document.documentName}${ext}`;

            res.setHeader("Content-Type", document.mimeType || "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
            res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
            res.send(document.fileContent);
        } catch (error) {
            console.error("Error in admin downloadDocument:", error);
            res.status(500).json({
                error: "Failed to download document",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Delete a document (admin — no ownership check)
     * DELETE /api/admin/documents/:id
     */
    async deleteDocument(req: Request, res: Response): Promise<void> {
        try {
            const documentId = Number.parseInt(req.params.id, 10);

            if (Number.isNaN(documentId) || documentId <= 0) {
                res.status(400).json({ error: "Invalid document ID" });
                return;
            }

            const deleted = await container.adminService.deleteDocumentForAdmin(documentId);

            if (!deleted) {
                res.status(404).json({ error: "Document not found" });
                return;
            }

            res.status(200).json({
                success: true,
                message: "Document deleted successfully",
                data: { id: deleted.id, documentName: deleted.documentName, deletedAt: new Date().toISOString() },
            });
        } catch (error) {
            console.error("Error in admin deleteDocument:", error);
            res.status(500).json({
                error: "Failed to delete document",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }
    /**
     * Archive a document (admin — no ownership check)
     * POST /api/admin/documents/:id/archive
     */
    async archiveDocument(req: Request, res: Response): Promise<void> {
        try {
            const documentId = Number.parseInt(req.params.id as string, 10);

            if (Number.isNaN(documentId) || documentId <= 0) {
                res.status(400).json({ error: "Invalid document ID" });
                return;
            }

            // Find true owner
            const ownerId = await container.adminService.getDocumentOwner(documentId);
            if (!ownerId) {
                res.status(404).json({ error: "Document not found" });
                return;
            }

            const compress = req.body.compress !== false;
            const compressionLevel = req.body.compressionLevel || 6;

            const archiveResult = await container.archiveService.archiveDocument(documentId, ownerId, { compress, compressionLevel });

            res.status(200).json({
                success: true,
                message: "Document archived successfully",
                data: archiveResult
            });
        } catch (error) {
            console.error("Error in admin archiveDocument:", error);
            res.status(500).json({
                error: "Failed to archive document",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Unarchive a document (admin — no ownership check)
     * POST /api/admin/documents/:id/unarchive
     */
    async unarchiveDocument(req: Request, res: Response): Promise<void> {
        try {
            const documentId = Number.parseInt(req.params.id as string, 10);

            if (Number.isNaN(documentId) || documentId <= 0) {
                res.status(400).json({ error: "Invalid document ID" });
                return;
            }

            // Find true owner
            const ownerId = await container.adminService.getDocumentOwner(documentId);
            if (!ownerId) {
                res.status(404).json({ error: "Document not found" });
                return;
            }

            const unarchiveResult = await container.archiveService.unarchiveDocument(documentId, ownerId);

            res.status(200).json({
                success: true,
                message: "Document unarchived successfully",
                data: unarchiveResult
            });
        } catch (error) {
            console.error("Error in admin unarchiveDocument:", error);
            res.status(500).json({
                error: "Failed to unarchive document",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Get role change audit logs
     * GET /api/admin/users/role-audit
     */
    async getUserRoleAuditLogs(req: Request, res: Response): Promise<void> {
        try {
            const limit = req.query.limit ? Number.parseInt(req.query.limit as string, 10) : 50;
            const offset = req.query.offset ? Number.parseInt(req.query.offset as string, 10) : 0;

            const { logs, total } = await container.adminService.getUserRoleAuditLogs(limit, offset);

            res.status(200).json({
                success: true,
                logs,
                total,
                pagination: { limit, offset, hasMore: offset + logs.length < total },
            });
        } catch (error) {
            console.error("Error in getUserRoleAuditLogs:", error);
            res.status(500).json({
                error: "Failed to fetch role audit logs",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }
}

export default new AdminController();
