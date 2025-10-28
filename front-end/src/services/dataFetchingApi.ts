import type { SourceDocument } from '../types/document';

const DATA_FETCHING_BASE_URL = 'http://localhost:5000';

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

// Interface for templates list response 
interface TemplatesListResponse {
  templates: ApiTemplate[];
  count: number;
  message: string;
}

// Interface for health response
interface HealthResponse {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}

class TemplateApiService {
  private baseUrl = DATA_FETCHING_BASE_URL;

  /**
   * Get all templates 
   */
  async getAllTemplates(language?: string): Promise<SourceDocument[]> {
    try {
      
      const params = new URLSearchParams();
      if (language) params.append('language', language);
      
      const queryString = params.toString();
      const url = queryString ? `${this.baseUrl}/templates?${queryString}` : `${this.baseUrl}/templates`;
      
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch templates: ${response.statusText}`);
      }

      const data: TemplatesListResponse = await response.json();
      
      // Convert API response to frontend SourceDocument format
      return data.templates.map(apiTemplate => this.mapApiTemplateToSourceDocument(apiTemplate));
    } catch (error) {
      console.error('Error fetching templates from backend service:', error);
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
      console.error('Error downloading template:', error);
      throw error;
    }
  }

  /**
   * Health check 
   */
  async healthCheck(): Promise<HealthResponse> {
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
   * Map API template format to frontend SourceDocument format
   */
  private mapApiTemplateToSourceDocument(apiTemplate: ApiTemplate): SourceDocument {
    // Extract folder from path (everything before the last '/')
    const folder = apiTemplate.path.includes('/') 
      ? apiTemplate.path.split('/').slice(0, -1).join('/') || 'root'
      : 'root';

    return {
      id: `template-${folder}-${apiTemplate.name.replace('.docx', '')}`,
      fileName: apiTemplate.name,
      fileType: apiTemplate.file_type,
      documentType: 'template',
      description: `${folder} template`,
      category: folder,
      lastModified: new Date(apiTemplate.last_modified),
      filePath: apiTemplate.path,
      size: apiTemplate.size,
      folder: folder,
      language: apiTemplate.language,
      sizeFormatted: apiTemplate.size_formatted
    };
  }

  /**
   * Get templates by language
   */
  async getTemplatesByLanguage(language: string): Promise<SourceDocument[]> {
    return this.getAllTemplates(language);
  }

  /**
   * Extract folders from templates
   */
  async getTemplateFolders(): Promise<string[]> {
    try {
      const templates = await this.getAllTemplates();
      const folders = Array.from(new Set(templates.map(template => template.folder)));
      return folders.sort();
    } catch (error) {
      console.error('Error extracting folders from templates:', error);
      throw error;
    }
  }
}

export const templateApiService = new TemplateApiService();