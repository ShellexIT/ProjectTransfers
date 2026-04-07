import { api } from "./authApi";

export interface UserWithStats {
    id: number;
    email: string;
    username: string;
    role: "admin" | "user" | "superadmin" | string;
    emailVerified: boolean;
    authProvider: string;
    displayName?: string;
    lastLoginAt?: string;
    createdAt?: string;
    documentCount?: number;
    lastDocumentCreated?: string;
}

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

export interface DocumentWithOwner {
    id: number;
    name: string;
    filePath: string;
    createdAt: string;
    isArchived: boolean;
    userId: number;
    ownerEmail: string;
    ownerUsername: string;
    ownerDisplayName?: string;
}

export interface DocumentAccessItem {
    id: number;
    userId: number;
    grantedBy: number;
    grantedAt: string;
    userEmail: string;
    username: string;
    displayName?: string;
    grantedByUsername?: string;
}

/**
 * Get all users in the system (admin only)
 */
export async function getAllUsers(): Promise<UserWithStats[]> {
    const response = await api.get("/api/admin/users");
    return response.data.users;
}

/**
 * Update a user's role (admin only)
 */
export async function updateUserRole(
    userId: number,
    role: "admin" | "user" | "superadmin"
): Promise<void> {
    await api.patch(`/api/admin/users/${userId}/role`, { role });
}

/**
 * Get system statistics (admin only)
 */
export async function getSystemStats(): Promise<SystemStats> {
    const response = await api.get("/api/admin/stats");
    return response.data.stats;
}

/**
 * Get all documents with pagination (admin only)
 */
export async function getAllDocuments(
    limit = 100,
    offset = 0
): Promise<{ documents: DocumentWithOwner[]; total: number; hasMore: boolean }> {
    const response = await api.get("/api/admin/documents", {
        params: { limit, offset },
    });
    return {
        documents: response.data.documents,
        total: response.data.pagination.total,
        hasMore: response.data.pagination.hasMore,
    };
}

/**
 * Grant document access to users (admin only)
  */
export async function grantDocumentAccess(
    documentId: number,
    userIds: number[]
): Promise<void> {
    await api.post(`/api/admin/documents/${documentId}/grant-access`, {
        userIds,
    });
}

/**
 * Revoke document access from a user (admin only)
 */
export async function revokeDocumentAccess(
    documentId: number,
    userId: number
): Promise<void> {
    await api.post(`/api/admin/documents/${documentId}/revoke-access`, {
        userId,
    });
}

/**
 * Get list of users who have access to a document (admin only)
 */
export async function getDocumentAccessList(
    documentId: number
): Promise<DocumentAccessItem[]> {
    const response = await api.get(`/api/admin/documents/${documentId}/access`);
    return response.data.accessList;
}

/**
 * Delete a document (admin only)
 */
export async function adminDeleteDocument(documentId: number): Promise<void> {
    await api.delete(`/api/admin/documents/${documentId}`);
}

/**
 * Download a document as a blob (admin only)
 */
export async function adminDownloadDocument(documentId: number, fileName: string): Promise<void> {
    const response = await api.get(`/api/admin/documents/${documentId}/download`, {
        responseType: "blob",
    });

    const contentDisposition = response.headers["content-disposition"];
    let filename = fileName;
    if (contentDisposition) {
        const match = contentDisposition.match(/filename="(.+)"/);
        if (match?.[1]) filename = match[1];
    }

    const blob = new Blob([response.data], {
        type: response.headers["content-type"] || "application/octet-stream",
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
}

/**
 * Archive a document (admin only)
 */
export async function adminArchiveDocument(documentId: number): Promise<void> {
    await api.post(`/api/admin/documents/${documentId}/archive`);
}

/**
 * Unarchive a document (admin only)
 */
export async function adminUnarchiveDocument(documentId: number): Promise<void> {
    await api.post(`/api/admin/documents/${documentId}/unarchive`);
}

// --- System Settings API ---

export interface SystemSetting {
    setting_key: string;
    setting_value: any;
    description: string;
    updated_at: string;
    updated_by: number | null;
}

export interface SystemSettingAuditLog {
    id: number;
    setting_key: string;
    old_value: any;
    new_value: any;
    changed_by_email?: string;
    changed_by_username?: string;
    changed_at: string;
}

/**
 * Get all system settings (admin only)
 */
export async function getSystemSettings(): Promise<SystemSetting[]> {
    const response = await api.get("/api/admin/settings");
    return response.data.settings;
}

/**
 * Update system settings (admin only)
 * @param settings An object where keys are setting keys and values are the new setting values.
 */
export async function updateSystemSettings(settings: Record<string, any>): Promise<void> {
    await api.put("/api/admin/settings", { settings });
}

/**
 * Get system settings audit logs (admin only)
 */
export async function getSystemSettingsAuditLogs(limit = 50, offset = 0): Promise<{ logs: SystemSettingAuditLog[]; count: number }> {
    const response = await api.get("/api/admin/settings/audit", {
        params: { limit, offset }
    });
    return {
        logs: response.data.logs,
        count: response.data.pagination.count
    };
}

// --- Role Audit Logs API ---

export interface RoleAuditLog {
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
}

/**
 * Get user role change audit logs (admin only)
 */
export async function getUserRoleAuditLogs(
    limit = 50,
    offset = 0
): Promise<{ logs: RoleAuditLog[]; total: number; hasMore: boolean }> {
    const response = await api.get("/api/admin/users/role-audit", {
        params: { limit, offset },
    });
    return {
        logs: response.data.logs,
        total: response.data.total,
        hasMore: response.data.pagination.hasMore,
    };
}
