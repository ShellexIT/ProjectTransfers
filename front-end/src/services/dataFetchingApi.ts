import type { SourceDocument, PlaceholderFieldMeta } from '../types/document';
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
  placeholderMeta: PlaceholderFieldMeta[] | null;
  isBuilderTemplate: boolean;
}

interface BuilderPlaceholderLookupResponse {
  found: boolean;
  isBuilderTemplate: boolean;
  placeholders: Array<{
    key: string;
    label: string;
    type: string;
    required: boolean;
    defaultValue: string;
    options: string[];
    helpText?: string;
  }>;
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

      const data = await response.json();
      logger.debug('Placeholders extracted:', data);

      
      return {
        ...data,
        placeholderMeta: null,
        isBuilderTemplate: false,
      };
    } catch (error) {
      logger.error('Error extracting placeholders:', error);
      throw error;
    }
  }


  async fetchBuilderPlaceholders(templateFilename: string): Promise<PlaceholderFieldMeta[] | null> {
    try {
      logger.debug('Checking if template has builder metadata:', templateFilename);

      const response = await fetch(
        `/api/templates/placeholders-by-filename/${encodeURIComponent(templateFilename)}`,
        { credentials: 'include' }
      );

      if (!response.ok) {
        logger.debug('Builder placeholder lookup failed (non-200), treating as legacy template');
        return null;
      }

      const data: BuilderPlaceholderLookupResponse = await response.json();

      if (data.found && data.isBuilderTemplate && data.placeholders.length > 0) {
        logger.info(`Template "${templateFilename}" is a Builder template with ${data.placeholders.length} rich fields`);

        
        return data.placeholders.map(p => ({
          key: p.key,
          label: p.label || p.key,
          fieldType: (p.type as PlaceholderFieldMeta['fieldType']) || 'text',
          required: p.required ?? true,
          defaultValue: p.defaultValue || '',
          options: p.options || [],
          helpText: p.helpText || '',
        }));
      }

      logger.debug(`Template "${templateFilename}" is not a Builder template`);
      return null;
    } catch (error) {
      logger.warn('Error fetching builder placeholders (falling back to standard):', error);
      return null;
    }
  }

 
  async getPlaceholdersForTemplate(templateName: string, language?: string): Promise<PlaceholdersResponse> {
    try {
      logger.debug('Getting placeholders for template:', templateName);

      const builderMeta = await this.fetchBuilderPlaceholders(templateName);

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

      const placeholdersResponse = await this.extractPlaceholders(templateFile);

      if (builderMeta && builderMeta.length > 0) {
        
        const builderKeys = builderMeta.map(m => m.key);
        
        const builderKeySet = new Set(builderKeys);
        const extraKeys = placeholdersResponse.placeholders.filter(k => !builderKeySet.has(k));
        
        const allKeys = [...builderKeys, ...extraKeys];

        return {
          placeholders: allKeys,
          count: allKeys.length,
          message: `Found ${allKeys.length} placeholders (Builder template)`,
          placeholderMeta: builderMeta,
          isBuilderTemplate: true,
        };
      }

      return {
        ...placeholdersResponse,
        placeholderMeta: null,
        isBuilderTemplate: false,
      };
    } catch (error) {
      logger.error('Error getting placeholders for template:', error);
      throw error;
    }
  }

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
        credentials: 'include',
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Download failed:', errorText);
        throw new Error(`Failed to download template: ${response.status} ${response.statusText}`);
      }

      const blob = await response.blob();
      logger.debug('Download successful, size:', blob.size);

      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      window.URL.revokeObjectURL(downloadUrl);
      
    } catch (error) {
      logger.error('Error downloading template:', error);
      throw error;
    }
  }

  /**
   * Delete template file via back-end service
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
        credentials: 'include',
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

    let folder = 'root';
    if (apiTemplate.path && apiTemplate.path.includes('\\')) {
      const pathParts = apiTemplate.path.split('\\');
      folder = pathParts[0] || 'root';
    } else if (apiTemplate.path && apiTemplate.path.includes('/')) {
      const pathParts = apiTemplate.path.split('/');
      folder = pathParts[0] || 'root';
    }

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

  private formatSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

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