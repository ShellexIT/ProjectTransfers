import type { SourceDocument } from '../types/document';

const DATA_FETCHING_BASE_URL = 'http://localhost:5080';

// Interface for document response
export interface ApiDocument {
  name: string;
  path: string;
  size: number;
  size_formatted: string;
  last_modified: string;
  language: string;
  file_type: string;
  folder: string;
}

export interface Template {
  name: string;
  path: string;
  size: number;
  size_formatted: string;
  last_modified: string;
  language: string;
  file_type: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}

// Interface for documents list response
interface DocumentsListResponse {
  documents: ApiDocument[];
  count: number;
  message: string;
}

// Interface for folders response
interface FoldersResponse {
  folders: string[];
  count: number;
  message: string;
}

class DocumentApiService {
  private baseUrl = DATA_FETCHING_BASE_URL;

  /**
   * Get all DOCX documents
   */
  async getAllDocuments(folder?: string, language?: string): Promise<SourceDocument[]> {
    try {
      // Build query parameters
      const params = new URLSearchParams();
      if (folder) params.append('folder', folder);
      if (language) params.append('language', language);

      const queryString = params.toString();
      const url = queryString ? `${this.baseUrl}/documents?${queryString}` : `${this.baseUrl}/documents`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Failed to fetch documents: ${response.statusText}`);
      }

      const data: DocumentsListResponse = await response.json();

      // Convert API response to frontend SourceDocument format
      return data.documents.map(apiDocument => this.mapApiDocumentToSourceDocument(apiDocument));
    } catch (error) {
      console.error('Error fetching documents from data-fetching service:', error);
      throw error;
    }
  }

  /**
   * Get all folders containing documents
   */
  async getDocumentFolders(): Promise<string[]> {
    try {
      const response = await fetch(`${this.baseUrl}/documents/folders`);

      if (!response.ok) {
        throw new Error(`Failed to fetch document folders: ${response.statusText}`);
      }

      const data: FoldersResponse = await response.json();
      return data.folders;
    } catch (error) {
      console.error('Error fetching document folders:', error);
      throw error;
    }
  }

  /**
   * Download a document file
   */
  async downloadDocument(documentPath: string): Promise<void> {
    try {
      const url = `${this.baseUrl}/documents/download/${encodeURIComponent(documentPath)}`;

      // Create a temporary link to trigger download
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'true');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

    } catch (error) {
      console.error('Error downloading document:', error);
      throw error;
    }
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{ status: string; service: string; version: string; timestamp: string }> {
    try {
      const response = await fetch(`${this.baseUrl}/health`);

      if (!response.ok) {
        throw new Error(`Health check failed: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error in health check:', error);
      throw error;
    }
  }

  /**
   * Map API document format to frontend SourceDocument format
   */
  private mapApiDocumentToSourceDocument(apiDocument: ApiDocument): SourceDocument {
    return {
      id: `doc-${apiDocument.folder}-${apiDocument.name.replace('.docx', '')}`,
      fileName: apiDocument.name,
      fileType: apiDocument.file_type,
      documentType: 'document',
      description: `${apiDocument.folder} document`,
      category: apiDocument.folder,
      lastModified: new Date(apiDocument.last_modified),
      filePath: apiDocument.path,
      size: apiDocument.size,
      folder: apiDocument.folder,
      language: apiDocument.language,
      sizeFormatted: apiDocument.size_formatted
    };
  }

  /**
   * Get documents by folder
   */
  async getDocumentsByFolder(folder: string): Promise<SourceDocument[]> {
    return this.getAllDocuments(folder);
  }

  /**
   * Get documents by language
   */
  async getDocumentsByLanguage(language: string): Promise<SourceDocument[]> {
    return this.getAllDocuments(undefined, language);
  }
}

export interface TemplatesListResponse {
  templates: Template[];
  count: number;
  message: string;
}

export interface TemplateSummaryResponse {
  total_templates: number;
  total_size: number;
  total_size_formatted: string;
  by_language: Record<string, any>;
  message: string;
}

class TemplateApiService {
  private baseUrl = DATA_FETCHING_BASE_URL;

  async getHealth(): Promise<HealthResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/health`);
      if (!response.ok) {
        throw new Error(`Health check failed: ${response.statusText}`);
      }
      return response.json();
    } catch (error) {
      console.error('Error in health check:', error);
      throw error;
    }
  }

  async getTemplates(language?: string): Promise<TemplatesListResponse> {
    const lang = language ? `?language=${language}` : '';
    const response = await fetch(`${this.baseUrl}/templates${lang}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch templates: ${response.statusText}`);
    }
    return response.json();
  }

  async getTemplateSummary() : Promise<TemplateSummaryResponse> {
    const response = await fetch(`${this.baseUrl}/templates/summary`);
    if (!response.ok) {
      throw new Error(`Failed to fetch template summary: ${response.statusText}`);
    }
    return response.json();
  }
}




export const documentApiService = new DocumentApiService();
export const templateApiService = new TemplateApiService();