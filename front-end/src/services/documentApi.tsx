export interface CreateDocumentRequest {
  document_name: string;
  file: File;
  data: Record<string, any>;
  userId: number;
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
}

export const documentApiService = new DocumentApiService();