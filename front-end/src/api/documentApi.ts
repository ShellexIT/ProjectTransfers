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

export async function getDocumentCount() {
    try {
        const response = await api.get("/api/documents/count");
        return response.data.data.count as number;
    } catch (error: unknown) {
        const message = extractErrorMessage(error, "Failed to fetch document count.");
        throw new Error(message);
    }
}
