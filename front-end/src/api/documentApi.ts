import { api, extractErrorMessage } from "./authApi";

export interface Document {
    id: number;
    userId: number;
    documentName: string;
    mimeType: string;
    fileSize: number;
    createdAt: string;
}

export async function getUserDocuments(limit?: number) {
    try {
        const params = limit ? { limit } : {};
        const response = await api.get("/api/documents/list", { params });
        return response.data.data as Document[];
    } catch (error: unknown) {
        const message = extractErrorMessage(error, "Failed to fetch documents.");
        throw new Error(message);
    }
}

export async function getDashboardStats() {
    try {
        const response = await api.get("/api/documents/stats");
        return response.data.data as { totalDocuments: number; completedToday: number };
    } catch (error: unknown) {
        const message = extractErrorMessage(error, "Failed to fetch dashboard stats.");
        throw new Error(message);
    }
}


// share document API
export async function shareDocument(documentId: string, userIds: number[]) {
    try {
        const response = await api.post("/api/documents/share", {
            documentId,
            userIds,
        });
        console.log("Share document response:", response);
        return response.data;
    } catch (error: unknown) {
        const message = extractErrorMessage(error, "Failed to share document.");
        throw new Error(message);
    }
}
