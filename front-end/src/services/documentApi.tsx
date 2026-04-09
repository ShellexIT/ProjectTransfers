import logger from '../utils/logger';

export interface CreateDocumentRequest {
  document_name: string;
  file: File;
  data: Record<string, any>;
  userId: number;
  projectId?: string;
  parentId?: string;
  replacementRules?: Array<{ from: string; to: string; occurrence: number }>;
  previewOnly?: boolean;
}

// interface for move document request
export interface MoveDocumentRequest {
  documentId: number;
  projectId: number | null;
}

class DocumentApiService {
  // private baseUrl = 'http://localhost:6001';
  private baseUrl = '/api/document-creation'; // Proxy path for frontend, this should later be sent to the back-end service instead of directly to document-creation
  async createDocument(request: CreateDocumentRequest): Promise<Blob> {
    const formData = new FormData();
    formData.append('document_name', request.document_name);
    formData.append('file', request.file);
    formData.append('data', JSON.stringify(request.data || {}));
    formData.append('userId', request.userId.toString());
    if (request.projectId) {
      formData.append('projectId', request.projectId);
    }
    if (request.parentId) {
      formData.append('parentId', request.parentId);
    }
    if (request.previewOnly) {
      formData.append('previewOnly', 'true');
    }
    if (request.replacementRules && request.replacementRules.length > 0) {
      formData.append('replacementRules', JSON.stringify(request.replacementRules));
    }

    logger.debug('Sending document creation request', {
      url: `${this.baseUrl}/document/create`,
      documentName: request.document_name,
      templateFileName: request.file.name,
      templateFileSize: request.file.size,
      dataKeys: Object.keys(request.data || {}),
      userId: request.userId
    });

    try {
      const response = await fetch(`${this.baseUrl}/document/create`, {
        method: 'POST',
        body: formData,
        // Add CORS mode
        mode: 'cors',
        credentials: 'include', // or 'include' if your backend uses credentials
      });

      logger.debug('Document creation response received', {
        status: response.status,
        headers: Object.fromEntries(response.headers.entries())
      });

      if (!response.ok) {
        // Try to parse structured error from our backend (e.g. DOCUMENT_LIMIT_REACHED)
        let errorData: any = {};
        try {
          errorData = await response.json();
        } catch {
          errorData = { message: `${response.status} ${response.statusText}` };
        }
        logger.error('Document creation API error', { status: response.status, errorData });
        // Throw an axios-like shaped error so extractApiError in the wizard can handle it
        const err: any = new Error(errorData.message || `Failed to create document: ${response.status}`);
        err.response = { status: response.status, data: errorData };
        throw err;
      }

      const blob = await response.blob();
      logger.debug('Document created successfully', {
        blobSize: blob.size,
        blobType: blob.type
      });

      return blob;
    } catch (error) {
      logger.error('Document creation fetch error', { error });
      if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
        throw new Error('CORS error: Cannot connect to document generation service. Please check if the service is running and CORS is configured.');
      }
      throw error;
    }
  }

  async downloadDocument(blob: Blob, filename: string): Promise<void> {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);

    logger.info('Document downloaded', { filename });
  }

  // Fetch user documents from backend
  async getUserDocuments(): Promise<any[]> {
    try {
      // Add timestamp to prevent caching
      const response = await fetch(`/api/documents/list?t=${Date.now()}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        logger.error('Failed to fetch user documents', { status: response.status });
        return [];
      }

      const result = await response.json();
      return result.success && result.data ? result.data : [];
    } catch (error) {
      logger.error('Error fetching user documents', { error });
      return [];
    }
  }

  // Fetch shared documents from backend
  async getSharedDocuments(): Promise<any[]> {
    try {
      const response = await fetch(`/api/documents/shared?t=${Date.now()}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        logger.error('Failed to fetch shared documents', { status: response.status });
        return [];
      }

      const result = await response.json();
      return result.success && result.data ? result.data : [];
    } catch (error) {
      logger.error('Error fetching shared documents', { error });
      return [];
    }
  }

  async getDocumentBlobFromBackend(
    documentId: number
  ): Promise<{ blob: Blob; filename: string; mimeType: string }> {
    const response = await fetch(`/api/documents/download/${documentId}`, {
      method: 'GET',
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch document: ${response.status}`);
    }

    const blob = await response.blob();
    const contentDisposition = response.headers.get('Content-Disposition');
    const mimeType = response.headers.get('Content-Type') || 'application/octet-stream';
    let extension = '.docx';
    if (mimeType.includes('csv')) extension = '.csv';
    else if (mimeType.includes('ms-excel')) extension = '.xls';
    else if (mimeType.includes('spreadsheetml')) extension = '.xlsx';
    let filename = `document_${documentId}${extension}`;

    if (contentDisposition) {
      const match = contentDisposition.match(/filename="(.+)"/);
      if (match && match[1]) {
        filename = match[1];
      }
    }

    return { blob, filename, mimeType };
  }

  // Download document from backend by ID
  async downloadDocumentFromBackend(documentId: number): Promise<void> {
    try {
      const { blob, filename } = await this.getDocumentBlobFromBackend(documentId);
      await this.downloadDocument(blob, filename);
    } catch (error) {
      logger.error('Error downloading document from backend', { documentId, error });
      throw error;
    }
  }

  // Test connection method
  async testConnection(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/hello`, {
        method: 'GET',
        mode: 'cors'
      });
      return response.ok;
    } catch (error) {
      logger.error('Document API connection test failed', { error });
      return false;
    }
  }

  async deleteDocument(documentId: number): Promise<void> {
    try {
      const response = await fetch(`/api/documents/${documentId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete document');
      }

      const result = await response.json();
      if (!result.success) {
        throw new Error(result.message || 'Failed to delete document');
      }

      logger.info('Document deleted successfully', { documentId, data: result.data });
    } catch (error) {
      logger.error('Error deleting document', { documentId, error });
      throw error;
    }
  }

  // Move document to different folder
  async moveDocument(documentId: number, projectId: number | null): Promise<any> {
    try {
      logger.info('Moving document', { documentId, projectId });

      const response = await fetch(`/api/documents/${documentId}/move`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ projectId })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to move document');
      }

      const result = await response.json();
      if (!result.success) {
        throw new Error(result.message || 'Failed to move document');
      }

      logger.info('Document moved successfully', {
        documentId,
        newProjectId: projectId,
        data: result.data
      });

      return result.data;
    } catch (error) {
      logger.error('Error moving document', { documentId, projectId, error });
      throw error;
    }
  }
}

export const documentApiService = new DocumentApiService();
