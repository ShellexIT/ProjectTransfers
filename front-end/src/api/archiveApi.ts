import { api, extractErrorMessage } from "./authApi";

export interface ArchivedDocument {
  id: number;
  userId: number;
  documentName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
  archived: boolean;
  archivedAt: string;
  isCompressed: boolean;
  projectId?: string;
}

export interface ArchiveResult {
  success: boolean;
  originalSize: number;
  compressedSize?: number;
  compressionRatio?: number;
}

export interface BatchArchiveResult {
  success: number;
  failed: number;
  results: Array<{
    documentId: number;
    success: boolean;
    originalSize?: number;
    compressedSize?: number;
    compressionRatio?: number;
    error?: string;
  }>;
}

export interface ArchiveStats {
  totalArchived: number;
  totalArchivedSize: number;
  totalCompressedSize: number;
  compressionRatio: number;
}

export interface ArchiveOptions {
  compress?: boolean;
  compressionLevel?: number; // 0-9
}

export interface UnarchiveResult {
  success: boolean;
  decompressed: boolean;
}

export interface BatchUnarchiveResult {
  success: number;
  failed: number;
  results: Array<{
    documentId: number;
    success: boolean;
    decompressed?: boolean;
    error?: string;
  }>;
}

export interface ArchiveOldResult {
  archivedCount: number;
  totalSizeReduced: number;
}


export async function archiveDocument(
  documentId: number,
  options: ArchiveOptions = { compress: true, compressionLevel: 6 }
): Promise<ArchiveResult> {
  try {
    const response = await api.post(`/api/documents/archive/${documentId}`, options);
    return response.data.data as ArchiveResult;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to archive document.");
    throw new Error(message);
  }
}


export async function archiveMultipleDocuments(
  documentIds: number[],
  options: ArchiveOptions = { compress: true, compressionLevel: 6 }
): Promise<BatchArchiveResult> {
  try {
    const response = await api.post("/api/documents/archive-batch", {
      documentIds,
      ...options,
    });
    return response.data.data as BatchArchiveResult;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to archive documents.");
    throw new Error(message);
  }
}


export async function unarchiveDocument(documentId: number): Promise<UnarchiveResult> {
  try {
    const response = await api.post(`/api/documents/unarchive/${documentId}`);
    return response.data.data as UnarchiveResult;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to unarchive document.");
    throw new Error(message);
  }
}

export async function unarchiveMultipleDocuments(
  documentIds: number[]
): Promise<BatchUnarchiveResult> {
  try {
    const response = await api.post("/api/documents/unarchive-batch", {
      documentIds
    });
    return response.data.data as BatchUnarchiveResult;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to unarchive documents.");
    throw new Error(message);
  }
}

export interface BatchDeleteResult {
  success: number;
  failed: number;
  results: Array<{
    documentId: number;
    success: boolean;
    documentName?: string;
    fileSize?: number;
    error?: string;
  }>;
}

/**
 * Permanently delete multiple documents in batch
 * @param documentIds - Array of document IDs to delete
 * @returns Batch deletion results
 */
export async function deleteMultipleDocuments(
  documentIds: number[]
): Promise<BatchDeleteResult> {
  try {
    const response = await api.delete("/api/documents/delete-batch", {
      data: { documentIds }
    });
    return response.data.data as BatchDeleteResult;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to delete documents.");
    throw new Error(message);
  }
}

export async function getArchivedDocuments(limit?: number): Promise<ArchivedDocument[]> {
  try {
    const params = limit ? { limit } : {};
    const response = await api.get("/api/documents/archived", { params });
    return response.data.data as ArchivedDocument[];
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to fetch archived documents.");
    throw new Error(message);
  }
}


export async function getArchiveStats(): Promise<ArchiveStats> {
  try {
    const response = await api.get("/api/documents/archive-stats");
    return response.data.data as ArchiveStats;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to fetch archive statistics.");
    throw new Error(message);
  }
}

export async function downloadArchivedDocument(documentId: number): Promise<void> {
  try {
    const response = await api.get(`/api/documents/archived/download/${documentId}`, {
      responseType: "blob",
    });

    const contentDisposition = response.headers["content-disposition"];
    const mimeType = response.headers["content-type"] || "application/octet-stream";
    let extension = '.docx';
    if (mimeType.includes('csv')) extension = '.csv';
    else if (mimeType.includes('ms-excel')) extension = '.xls';
    else if (mimeType.includes('spreadsheetml')) extension = '.xlsx';
    let filename = `archived_document_${documentId}${extension}`;

    if (contentDisposition) {
      const match = contentDisposition.match(/filename="(.+)"/);
      if (match?.[1]) {
        filename = match[1];
      }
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
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to download archived document.");
    throw new Error(message);
  }
}


export async function archiveOldDocuments(
  olderThanDays: number = 30,
  options: ArchiveOptions = { compress: true, compressionLevel: 6 }
): Promise<ArchiveOldResult> {
  try {
    const response = await api.post("/api/documents/archive-old", {
      olderThanDays,
      ...options,
    });
    return response.data.data as ArchiveOldResult;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to archive old documents.");
    throw new Error(message);
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Number.parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
}

export function formatCompressionRatio(ratio: number): string {
  return `${ratio.toFixed(1)}% saved`;
}