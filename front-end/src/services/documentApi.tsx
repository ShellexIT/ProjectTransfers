export interface CreateDocumentRequest {
  document_name: string;
  file: File;
  data: Record<string, any>;
}

class DocumentApiService {
  private baseUrl = 'http://localhost:6001';

  async createDocument(request: CreateDocumentRequest): Promise<Blob> {
    const formData = new FormData();
    formData.append('document_name', request.document_name);
    formData.append('file', request.file);
    formData.append('data', JSON.stringify(request.data || {}));

    console.log('Sending document creation request to:', `${this.baseUrl}/document/create`);
    console.log('Request details:', {
      documentName: request.document_name,
      templateFileName: request.file.name,
      templateFileSize: request.file.size,
      data: request.data
    });

    const response = await fetch(`${this.baseUrl}/document/create`, {
      method: 'POST',
      body: formData,
    });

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
}

export const documentApiService = new DocumentApiService();