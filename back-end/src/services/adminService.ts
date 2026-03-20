import { Pool } from "pg";
import type { User } from "../repositories/userRepository";

export interface SystemStats {
    totalUsers: number;
    totalDocuments: number;
    totalTemplates: number;
    adminUsers: number;
    regularUsers: number;
    localAuthUsers: number;
    azureAdUsers: number;
    documentsCreatedToday: number;
    documentsCreatedThisWeek: number;
    documentsCreatedThisMonth: number;
}

export interface UserWithStats extends User {
    documentCount?: number;
    lastDocumentCreated?: Date;
}

export interface DocumentAccessGrant {
    id: number;
    documentId: number;
    userId: number;
    grantedBy: number;
    grantedAt: Date;
}

export class AdminService {
    constructor(private readonly pool: Pool) { }

    /**
     * Get all users in the system with their statistics
     */
    async getAllUsers(): Promise<UserWithStats[]> {
        const query = `
      SELECT 
        u.id,
        u.email,
        u.username,
        u.email_verified,
        u.auth_provider,
        u.azure_ad_id,
        u.display_name,
        u.role,
        u.last_login_at,
        u.created_at,
        COUNT(d.id) as document_count,
        MAX(d.created_at) as last_document_created
      FROM "user" u
      LEFT JOIN "document" d ON d.user_id = u.id
      GROUP BY u.id, u.email, u.username, u.email_verified, u.auth_provider, 
               u.azure_ad_id, u.display_name, u.role, u.last_login_at, u.created_at
      ORDER BY u.created_at DESC
    `;

        const result = await this.pool.query(query);

        return result.rows.map((row) => ({
            id: row.id,
            email: row.email,
            username: row.username,
            emailVerified: row.email_verified,
            authProvider: row.auth_provider,
            azureAdId: row.azure_ad_id || undefined,
            displayName: row.display_name || undefined,
            role: row.role,
            lastLoginAt: row.last_login_at || undefined,
            createdAt: row.created_at || undefined,
            documentCount: Number.parseInt(row.document_count, 10) || 0,
            lastDocumentCreated: row.last_document_created || undefined,
            azureGroups: undefined, // Don't expose sensitive group data in admin list
        }));
    }

    /**
     * Update a user's role (admin promotion/demotion)
     */
    async updateUserRole(
        userId: number,
        newRole: "admin" | "user" | "superadmin",
        adminId: number
    ): Promise<User> {
        const client = await this.pool.connect();
        try {
            await client.query("BEGIN");

            // Prevent self-demotion from superadmin/admin if not allowed, but here we just prevent any self-demotion
            if (userId === adminId && newRole !== "superadmin") {
                throw new Error("Cannot demote yourself");
            }

            // Get the old role
            const oldUserResult = await client.query('SELECT role FROM "user" WHERE id = $1', [userId]);
            if (oldUserResult.rowCount === 0) {
                throw new Error("User not found");
            }
            const oldRole = oldUserResult.rows[0].role;

            // Update user role
            const updateQuery = `
              UPDATE "user"
              SET role = $1
              WHERE id = $2
              RETURNING id, email, username, email_verified, auth_provider, azure_ad_id,
                        display_name, role, last_login_at, created_at
            `;
            const result = await client.query(updateQuery, [newRole, userId]);

            // Only insert audit log if role actually changed
            if (oldRole !== newRole) {
                const auditQuery = `
                  INSERT INTO "user_role_audit" (user_id, old_role, new_role, changed_by)
                  VALUES ($1, $2, $3, $4)
                `;
                await client.query(auditQuery, [userId, oldRole, newRole, adminId]);
            }

            await client.query("COMMIT");
            return this.mapRowToUser(result.rows[0]);
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Get system-wide statistics
     */
    async getSystemStats(): Promise<SystemStats> {
        const query = `
      SELECT 
        COUNT(DISTINCT u.id) as total_users,
        COUNT(DISTINCT u.id) FILTER (WHERE u.role IN ('admin', 'superadmin')) as admin_users,
        COUNT(DISTINCT u.id) FILTER (WHERE u.role = 'user') as regular_users,
        COUNT(DISTINCT u.id) FILTER (WHERE u.auth_provider = 'local') as local_auth_users,
        COUNT(DISTINCT u.id) FILTER (WHERE u.auth_provider = 'azure_ad') as azure_ad_users,
        COUNT(DISTINCT d.id) as total_documents,
        COUNT(DISTINCT d.id) FILTER (WHERE d.created_at >= CURRENT_DATE) as documents_today,
        COUNT(DISTINCT d.id) FILTER (WHERE d.created_at >= CURRENT_DATE - INTERVAL '7 days') as documents_week,
        COUNT(DISTINCT d.id) FILTER (WHERE d.created_at >= CURRENT_DATE - INTERVAL '30 days') as documents_month
      FROM "user" u
      LEFT JOIN "document" d ON d.user_id = u.id
    `;

        const result = await this.pool.query(query);
        const row = result.rows[0];

        // Get template count from data-fetching service (placeholder - will need to implement)
        const totalTemplates = 0; // TODO: Fetch from data-fetching service

        return {
            totalUsers: Number.parseInt(row.total_users, 10),
            totalDocuments: Number.parseInt(row.total_documents, 10),
            totalTemplates,
            adminUsers: Number.parseInt(row.admin_users, 10),
            regularUsers: Number.parseInt(row.regular_users, 10),
            localAuthUsers: Number.parseInt(row.local_auth_users, 10),
            azureAdUsers: Number.parseInt(row.azure_ad_users, 10),
            documentsCreatedToday: Number.parseInt(row.documents_today, 10),
            documentsCreatedThisWeek: Number.parseInt(row.documents_week, 10),
            documentsCreatedThisMonth: Number.parseInt(row.documents_month, 10),
        };
    }

    /**
     * Get all documents with owner information (admin view)
     */
    async getAllDocuments(limit = 100, offset = 0): Promise<any[]> {
        const query = `
      SELECT 
        d.id,
        d.document_name AS name,
        d.created_at,
        d.archived AS is_archived,
        d.user_id,
        u.email as owner_email,
        u.username as owner_username,
        u.display_name as owner_display_name
      FROM "document" d
      INNER JOIN "user" u ON d.user_id = u.id
      ORDER BY d.created_at DESC
      LIMIT $1 OFFSET $2
    `;

        const result = await this.pool.query(query, [limit, offset]);

        return result.rows.map((row) => ({
            id: row.id,
            name: row.name,
            createdAt: row.created_at,
            isArchived: row.is_archived,
            userId: row.user_id,
            ownerEmail: row.owner_email,
            ownerUsername: row.owner_username,
            ownerDisplayName: row.owner_display_name,
        }));
    }

    /**
     * Get total document count (for pagination)
     */
    async getTotalDocumentCount(): Promise<number> {
        const query = `SELECT COUNT(*) as count FROM "document"`;
        const result = await this.pool.query(query);
        return Number.parseInt(result.rows[0].count, 10);
    }

    /**
     * Grant document access to specific users
     */
    async grantDocumentAccess(
        documentId: number,
        userIds: number[],
        grantedBy: number
    ): Promise<void> {
        // First verify document exists
        const docCheck = await this.pool.query(
            'SELECT id FROM "document" WHERE id = $1',
            [documentId]
        );

        if (docCheck.rowCount === 0) {
            throw new Error("Document not found");
        }

        // Insert share records (ON CONFLICT DO NOTHING prevents duplicates)
        const values = userIds
            .map((_, index) => {
                const offset = index * 3;
                return `($${offset + 1}, $${offset + 2}, $${offset + 3}, 'view')`;
            })
            .join(", ");

        const query = `
      INSERT INTO "document_share" (document_id, owner_user_id, shared_with_user_id, permission)
      VALUES ${values}
      ON CONFLICT (document_id, shared_with_user_id) DO NOTHING
    `;

        const params: any[] = [];
        for (const userId of userIds) {
            params.push(documentId, grantedBy, userId);
        }

        await this.pool.query(query, params);
    }

    /**
     * Revoke document access from a user
     */
    async revokeDocumentAccess(
        documentId: number,
        userId: number
    ): Promise<void> {
        const query = `
      DELETE FROM "document_share"
      WHERE document_id = $1 AND shared_with_user_id = $2
    `;

        await this.pool.query(query, [documentId, userId]);
    }

    /**
     * Get all users who have access to a document
     */
    async getDocumentAccessList(documentId: number): Promise<any[]> {
        const query = `
      SELECT 
        ds.id,
        ds.shared_with_user_id AS user_id,
        ds.owner_user_id AS granted_by,
        ds.shared_at AS granted_at,
        u.email,
        u.username,
        u.display_name,
        g.username as granted_by_username
      FROM "document_share" ds
      INNER JOIN "user" u ON ds.shared_with_user_id = u.id
      LEFT JOIN "user" g ON ds.owner_user_id = g.id
      WHERE ds.document_id = $1
      ORDER BY ds.shared_at DESC
    `;

        const result = await this.pool.query(query, [documentId]);

        return result.rows.map((row) => ({
            id: row.id,
            userId: row.user_id,
            grantedBy: row.granted_by,
            grantedAt: row.granted_at,
            userEmail: row.email,
            username: row.username,
            displayName: row.display_name,
            grantedByUsername: row.granted_by_username,
        }));
    }

    /**
     * Get the real owner user_id of a document
     */
    async getDocumentOwner(documentId: number): Promise<number | null> {
        const query = 'SELECT user_id FROM "document" WHERE id = $1';
        const result = await this.pool.query(query, [documentId]);
        if (result.rows.length === 0) return null;
        return result.rows[0].user_id;
    }

    /**
     * Map database row to User object
     */
    private mapRowToUser(row: any): User {
        return {
            id: row.id,
            email: row.email,
            username: row.username,
            emailVerified: row.email_verified,
            authProvider: row.auth_provider,
            azureAdId: row.azure_ad_id || undefined,
            displayName: row.display_name || undefined,
            role: row.role || "user",
            lastLoginAt: row.last_login_at || undefined,
            createdAt: row.created_at || undefined,
            azureGroups: undefined,
        };
    }

    /**
     * Get a single document's content for admin download (no ownership check)
     */
    async getDocumentForAdmin(documentId: number): Promise<{
        id: number;
        documentName: string;
        mimeType: string;
        fileContent: Buffer;
        isCompressed: boolean;
    } | null> {
        const query = `
            SELECT id, document_name, mime_type, file_content, is_compressed
            FROM "document"
            WHERE id = $1
        `;
        const result = await this.pool.query(query, [documentId]);
        if (result.rows.length === 0) return null;
        const row = result.rows[0];
        return {
            id: row.id,
            documentName: row.document_name,
            mimeType: row.mime_type,
            fileContent: row.file_content,
            isCompressed: row.is_compressed,
        };
    }

    /**
     * Permanently delete a document by ID (no ownership check — admin only)
     */
    async deleteDocumentForAdmin(documentId: number): Promise<{ id: number; documentName: string } | null> {
        const query = `
            DELETE FROM "document"
            WHERE id = $1
            RETURNING id, document_name
        `;
        const result = await this.pool.query(query, [documentId]);
        if (result.rows.length === 0) return null;
        return {
            id: result.rows[0].id,
            documentName: result.rows[0].document_name,
        };
    }

    /**
     * Get role change audit logs with user and changer details
     */
    async getUserRoleAuditLogs(limit = 50, offset = 0): Promise<{
        logs: Array<{
            id: number;
            userId: number;
            userEmail: string;
            userUsername: string;
            userDisplayName?: string;
            oldRole: string;
            newRole: string;
            changedById: number;
            changedByEmail: string;
            changedByUsername: string;
            changedAt: string;
        }>;
        total: number;
    }> {
        const logsQuery = `
            SELECT
                a.id,
                a.user_id,
                u.email        AS user_email,
                u.username     AS user_username,
                u.display_name AS user_display_name,
                a.old_role,
                a.new_role,
                a.changed_by,
                cb.email       AS changed_by_email,
                cb.username    AS changed_by_username,
                a.changed_at
            FROM "user_role_audit" a
            JOIN "user" u  ON a.user_id    = u.id
            JOIN "user" cb ON a.changed_by = cb.id
            ORDER BY a.changed_at DESC
            LIMIT $1 OFFSET $2
        `;
        const countQuery = `SELECT COUNT(*) FROM "user_role_audit"`;

        const [logsResult, countResult] = await Promise.all([
            this.pool.query(logsQuery, [limit, offset]),
            this.pool.query(countQuery),
        ]);

        return {
            logs: logsResult.rows.map(row => ({
                id: row.id,
                userId: row.user_id,
                userEmail: row.user_email,
                userUsername: row.user_username,
                userDisplayName: row.user_display_name || undefined,
                oldRole: row.old_role,
                newRole: row.new_role,
                changedById: row.changed_by,
                changedByEmail: row.changed_by_email,
                changedByUsername: row.changed_by_username,
                changedAt: row.changed_at,
            })),
            total: Number.parseInt(countResult.rows[0].count, 10),
        };
    }
}
