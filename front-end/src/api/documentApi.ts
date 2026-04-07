import { api, extractErrorMessage } from "./authApi";

export interface Document {
    id: number;
    userId: number;
    documentName: string;
    mimeType: string;
    fileSize: number;
    createdAt: string;
    projectId?: number | null; 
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


// Share document with multiple users
export async function shareDocument(documentId: string, userIds: number[]) {
    try {
        const response = await api.post("/api/documents/share", {
            documentId,
            userIds,
        });
        return response.data;
    } catch (error: unknown) {
        const message = extractErrorMessage(error, "Failed to share document.");
        throw new Error(message);
    }
}

// Get documents shared with current user
export async function getSharedDocuments(limit?: number) {
    try {
        const params = limit ? { limit } : {};
        const response = await api.get("/api/documents/shared", { params });
        return response.data.data as Document[];
    } catch (error: unknown) {
        const message = extractErrorMessage(error, "Failed to fetch shared documents.");
        throw new Error(message);
    }
}

export interface UnseenShare {
    id: number;
    documentName: string;
    ownerUsername: string;
    sharedAt: string;
}

// Get unseen shared documents (for login notification)
export async function getUnseenSharedDocuments(): Promise<UnseenShare[]> {
    try {
        const response = await api.get("/api/documents/share/unseen");
        return response.data.data as UnseenShare[];
    } catch (error: unknown) {
        const message = extractErrorMessage(error, "Failed to fetch unseen shares.");
        throw new Error(message);
    }
}

// Mark all unseen shares as seen
export async function markSharesAsSeen(): Promise<void> {
    try {
        await api.patch("/api/documents/share/mark-seen");
    } catch (error: unknown) {
        const message = extractErrorMessage(error, "Failed to mark shares as seen.");
        throw new Error(message);
    }
}




// Move a document to a different folder
export async function moveDocument(documentId: number, projectId: number | null): Promise<any> {
    try {
        console.log(`Moving document ${documentId} to project:`, projectId);
        
        const response = await api.patch(`/api/documents/${documentId}/move`, {
            projectId: projectId
        });
        
        return response.data;
    } catch (error: unknown) {
        const message = extractErrorMessage(error, "Failed to move document.");
        console.error('Move document error:', error);
        throw new Error(message);
    }
}

// Move multiple documents to a different folder/project (batch operation)
export async function moveMultipleDocuments(documentIds: number[], projectId: number | null): Promise<any> {
  try {
    console.log(`Moving ${documentIds.length} documents to project:`, projectId);
    
    // Execute individual moves in parallel
    const results = await Promise.allSettled(
      documentIds.map(id => moveDocument(id, projectId))
    );
    
    const succeeded = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;
    
    if (failed > 0) {
      console.warn(`${failed} documents failed to move`);
    }
    
    return { success: succeeded, failed };
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to move documents.");
    console.error('Batch move documents error:', error);
    throw new Error(message);
  }
}

//Get available projects/folders for moving documents
export async function getMoveDestinations(): Promise<any[]> {
    try {
        const response = await api.get("/api/projects");
        return response.data.data || [];
    } catch (error: unknown) {
        const message = extractErrorMessage(error, "Failed to fetch move destinations.");
        console.error('Get move destinations error:', error);
        throw new Error(message);
    }
}