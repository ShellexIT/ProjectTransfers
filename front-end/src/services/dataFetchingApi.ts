import type { SourceDocument } from '../types/document';
import logger from '../utils/logger';

const DATA_FETCHING_BASE_URL = '/api/data-fetching';

// Interface for template response
export interface ApiTemplate {
  name: string;
  path: string;
  size: number;
  size_formatted: string;
  last_modified: string;
  language: string;
  file_type: string;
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

// Interface for templates list response 
interface TemplatesListResponse {
  templates: ApiTemplate[];
  count: number;
  message: string;
}

// Interface for placeholder extraction response
export interface PlaceholdersResponse {
  placeholders: string[];
  count: number;
  message: string;
}

class TemplateApiService {
  private baseUrl = DATA_FETCHING_BASE_URL;

  /**
   * Get all templates 
   */
  async getAllTemplates(language?: string): Promise<SourceDocument[]> {
    try {
      logger.debug('Fetching templates from backend...');

      const params = new URLSearchParams();
      if (language) params.append('language', language);

      const queryString = params.toString();
      const url = queryString ? `${this.baseUrl}/templates?${queryString}` : `${this.baseUrl}/templates`;

      logger.debug('API URL:', url);

      const response = await fetch(url);

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('API Error Response:', errorText);
        throw new Error(`Failed to fetch templates: ${response.status} ${response.statusText}`);
      }

      const data: TemplatesListResponse = await response.json();
      logger.debug('API Response received:', data);

      if (!data.templates || !Array.isArray(data.templates)) {
        logger.warn('No templates array in response, returning empty array');
        return [];
      }

      logger.debug(`Found ${data.templates.length} templates`);

      // Convert API response to frontend SourceDocument format
      const mappedTemplates = data.templates.map(apiTemplate => this.mapApiTemplateToSourceDocument(apiTemplate));
      logger.debug('Mapped templates:', mappedTemplates);

      return mappedTemplates;
    } catch (error) {
      logger.error('Error fetching templates from backend service:', error);
      throw error;
    }
  }

  /**
   * Download a template file
   */
  async downloadTemplate(templateName: string, language?: string): Promise<void> {
    try {
      const params = new URLSearchParams();
      if (language) params.append('language', language);

      const queryString = params.toString();
      const url = queryString
        ? `${this.baseUrl}/templates/${encodeURIComponent(templateName)}?${queryString}`
        : `${this.baseUrl}/templates/${encodeURIComponent(templateName)}`;

      // Create a temporary link for downloads
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'true');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

    } catch (error) {
      logger.error('Error downloading template:', error);
      throw error;
    }
  }

  /**
   * Get template file as Blob (for placeholder extraction)
   */
  async getTemplateFile(templateName: string, language?: string): Promise<Blob> {
    try {
      const params = new URLSearchParams();
      if (language) params.append('language', language);

      const queryString = params.toString();
      const url = queryString
        ? `${this.baseUrl}/templates/${encodeURIComponent(templateName)}?${queryString}`
        : `${this.baseUrl}/templates/${encodeURIComponent(templateName)}`;

      logger.debug('Fetching template file:', url);

      const response = await fetch(url);

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to fetch template file:', errorText);
        throw new Error(`Failed to fetch template: ${response.status} ${response.statusText}`);
      }

      const blob = await response.blob();
      logger.debug('Template file fetched:', { size: blob.size, type: blob.type });
      
      return blob;
    } catch (error) {
      logger.error('Error fetching template file:', error);
      throw error;
    }
  }

  /**
   * Extract placeholders from a template file using POST /extract-placeholders
   */
  async extractPlaceholders(templateFile: File): Promise<PlaceholdersResponse> {
    try {
      const formData = new FormData();
      formData.append('file', templateFile);

      logger.debug('Extracting placeholders from:', templateFile.name);

      const response = await fetch(`${this.baseUrl}/extract-placeholders`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to extract placeholders:', errorText);
        throw new Error(`Failed to extract placeholders: ${response.status} ${response.statusText}`);
      }

      const data: PlaceholdersResponse = await response.json();
      logger.debug('Placeholders extracted:', data);

      return data;
    } catch (error) {
      logger.error('Error extracting placeholders:', error);
      throw error;
    }
  }

  /**
   * Get placeholders for a template (combines getTemplateFile + extractPlaceholders)
   * Use this method when user clicks "Generate Form"
   */
  async getPlaceholdersForTemplate(templateName: string, language?: string): Promise<PlaceholdersResponse> {
    try {
      logger.debug('Getting placeholders for template:', templateName);

      // Step 1: Get template file
      const templateBlob = await this.getTemplateFile(templateName, language);
      
      // Determine MIME type based on extension
      const ext = templateName.split('.').pop()?.toLowerCase();
      let mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      if (ext === 'csv') mimeType = 'text/csv';
      else if (ext === 'xls') mimeType = 'application/vnd.ms-excel';
      else if (ext === 'xlsx') mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

      // Convert blob to File with correct MIME type
      const templateFile = new File([templateBlob], templateName, {
        type: mimeType
      });

      // Step 2: Extract placeholders
      const placeholdersResponse = await this.extractPlaceholders(templateFile);

      return placeholdersResponse;
    } catch (error) {
      logger.error('Error getting placeholders for template:', error);
      throw error;
    }
  }

  /**
   * Download template file from back-end service
   * @param filename - The template filename (e.g., "template.docx")
   * @param relativePath - Optional relative path to the template (e.g., "Invoices")
   */
  async downloadTemplateFromBackend(filename: string, relativePath?: string): Promise<void> {
    try {
      logger.debug('Downloading template:', { filename, relativePath });

      const params = new URLSearchParams();
      params.append('filename', filename);
      if (relativePath) {
        params.append('relative_path', relativePath);
      }

      const url = `/api/documents/templates/download?${params.toString()}`;
      logger.debug('Download URL:', url);

      const response = await fetch(url, {
        method: 'GET',
        credentials: 'include', // Include session cookie
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Download failed:', errorText);
        throw new Error(`Failed to download template: ${response.status} ${response.statusText}`);
      }

      // Get the blob from response
      const blob = await response.blob();
      logger.debug('Download successful, size:', blob.size);

      // Create a temporary link and trigger download
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up the blob URL
      window.URL.revokeObjectURL(downloadUrl);
      
    } catch (error) {
      logger.error('Error downloading template:', error);
      throw error;
    }
  }

  /**
   * Delete template file via back-end service
   * @param filename - The template filename to delete
   * @param relativePath - Optional relative path to the template
   */
  async deleteTemplateFromBackend(filename: string, relativePath?: string): Promise<void> {
    try {
      logger.debug('Deleting template:', { filename, relativePath });

      const params = new URLSearchParams();
      params.append('filename', filename);
      if (relativePath) {
        params.append('relative_path', relativePath);
      }

      const url = `/api/documents/templates/delete?${params.toString()}`;
      logger.debug('Delete URL:', url);

      const response = await fetch(url, {
        method: 'DELETE',
        credentials: 'include', // Include session cookie
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Delete failed:', errorText);
        throw new Error(`Failed to delete template: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      logger.debug('Delete successful:', result);
      
    } catch (error) {
      logger.error('Error deleting template:', error);
      throw error;
    }
  }

  /**
   * Health check 
   */
  async healthCheck(): Promise<{ status: string }> {
    try {
      const response = await fetch(`${this.baseUrl}/health`);

      if (!response.ok) {
        throw new Error(`Health check failed: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      logger.error('Error in health check:', error);
      throw error;
    }
  }

  /**
   * Map API template format to frontend SourceDocument format
   */
  private mapApiTemplateToSourceDocument(apiTemplate: ApiTemplate): SourceDocument {
    logger.debug('Mapping API template:', apiTemplate);

    // Better folder extraction from path
    let folder = 'root';
    if (apiTemplate.path && apiTemplate.path.includes('\\')) {
      // Extract the first folder from the path
      const pathParts = apiTemplate.path.split('\\');
      folder = pathParts[0] || 'root';
    } else if (apiTemplate.path && apiTemplate.path.includes('/')) {
      // Handle forward slashes too
      const pathParts = apiTemplate.path.split('/');
      folder = pathParts[0] || 'root';
    }

    // Handle potential date parsing issues
    let lastModified: Date;
    try {
      lastModified = new Date(apiTemplate.last_modified);
      if (isNaN(lastModified.getTime())) {
        lastModified = new Date(); 
      }
    } catch {
      lastModified = new Date();
    }

    const mappedDocument: SourceDocument = {
      id: `template-${folder}-${apiTemplate.name.replace('.docx', '')}-${Math.random().toString(36).substr(2, 9)}`,
      fileName: apiTemplate.name,
      fileType: apiTemplate.file_type || 'docx',
      documentType: 'template',
      description: `${folder} template`,
      category: folder,
      lastModified: lastModified,
      filePath: apiTemplate.path,
      size: apiTemplate.size || 0,
      folder: folder,
      language: apiTemplate.language || 'english',
      sizeFormatted: apiTemplate.size_formatted || this.formatSize(apiTemplate.size || 0)
    };

    logger.debug('Mapped to:', mappedDocument);
    return mappedDocument;
  }

  /**
   * Format file size
   */
  private formatSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Test backend connection
   */
  async testConnection(): Promise<boolean> {
    try {
      const health = await this.healthCheck();
      logger.debug('Backend connection successful:', health);
      return true;
    } catch (error) {
      logger.error('Backend connection failed:', error);
      return false;
    }
  }
}

export interface TemplateSummaryResponse {
  total_templates: number;
  total_size: number;
  total_size_formatted: string;
  by_language: Record<string, any>;
  message: string;
}


export const templateApiService = new TemplateApiService();