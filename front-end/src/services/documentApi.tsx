export interface CreateDocumentRequest {
  document_name: string;
  file: File;
  data: Record<string, any>;
  userId: number;
  projectId?: string;
  parentId?: string;
  previewOnly?: boolean;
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
    if(request.previewOnly) {
      formData.append('previewOnly', 'true');
    }

    console.log('Sending document creation request to:', `${this.baseUrl}/document/create`);
    console.log('Request details:', {
      documentName: request.document_name,
      templateFileName: request.file.name,
      templateFileSize: request.file.size,
      dataKeys: Object.keys(request.data || {}),
      data: request.data,
      userId: request.userId
    });
    console.log('FormData "data" field (stringified):', JSON.stringify(request.data || {}));

    try {
      const response = await fetch(`${this.baseUrl}/document/create`, {
        method: 'POST',
        body: formData,
        // Add CORS mode
        mode: 'cors',
        credentials: 'include', // or 'include' if your backend uses credentials
      });

      console.log('Response status:', response.status);
      console.log('Response headers:', Object.fromEntries(response.headers.entries()));

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API Error Response:', errorText);
        throw new Error(`Failed to create document: ${response.status} ${response.statusText}`);
      }

      const blob = await response.blob();
      console.log('Document creation response:', {
        blobSize: blob.size,
        blobType: blob.type
      });

      return blob;
    } catch (error) {
      console.error('Fetch error:', error);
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

    console.log('Document downloaded:', filename);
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
        console.error('Failed to fetch documents:', response.status);
        return [];
      }

      const result = await response.json();
      return result.success && result.data ? result.data : [];
    } catch (error) {
      console.error('Error fetching user documents:', error);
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
        console.error('Failed to fetch shared documents:', response.status);
        return [];
      }

      const result = await response.json();
      return result.success && result.data ? result.data : [];
    } catch (error) {
      console.error('Error fetching shared documents:', error);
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
    let filename = `document_${documentId}.docx`;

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
      console.error('Error downloading document from backend:', error);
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
      console.error('Connection test failed:', error);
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

      console.log('Document deleted successfully:', result.data);
    } catch (error) {
      console.error('Error deleting document:', error);
      throw error;
    }
  }
}

export const documentApiService = new DocumentApiService();