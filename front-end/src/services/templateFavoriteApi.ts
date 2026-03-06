// services/templateFavoriteApi.ts
// Frontend API service for template favorites

import logger from '../utils/logger';

const FAVORITES_BASE_URL = '/api/documents/templates/favorites';

export interface TemplateFavorite {
  id: number;
  userId: number;
  templateName: string;
  templatePath: string;
  createdAt: string;
}

export interface FavoriteToggleResponse {
  success: boolean;
  message: string;
  data: {
    isFavorite: boolean;
  };
}

export interface FavoriteStatusResponse {
  success: boolean;
  data: {
    favorites: Record<string, boolean>;
  };
}

class TemplateFavoriteApiService {
  private baseUrl = FAVORITES_BASE_URL;

  /**
   * Toggle favorite status for a template
   */
  async toggleFavorite(
    templateName: string,
    templatePath: string
  ): Promise<{ isFavorite: boolean }> {
    try {
      const response = await fetch(`${this.baseUrl}/toggle`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          templateName,
          templatePath,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        logger.error('Toggle favorite failed', { templateName, status: response.status, error: errorData });
        throw new Error(errorData.message || `Failed to toggle favorite: ${response.status}`);
      }

      const result: FavoriteToggleResponse = await response.json();
      return result.data;
    } catch (error) {
      logger.error('Error toggling favorite', { templateName, error });
      throw error;
    }
  }

  /**
   * Add template to favorites
   */
  async addFavorite(
    templateName: string,
    templatePath: string
  ): Promise<void> {
    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          templateName,
          templatePath,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        logger.error('Add favorite failed', { templateName, status: response.status, error: errorData });
        throw new Error(errorData.message || `Failed to add favorite: ${response.status}`);
      }
    } catch (error) {
      logger.error('Error adding favorite', { templateName, error });
      throw error;
    }
  }

  /**
   * Remove template from favorites
   */
  async removeFavorite(
    templateName: string,
    templatePath: string
  ): Promise<void> {
    try {
      const response = await fetch(this.baseUrl, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          templateName,
          templatePath,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        logger.error('Remove favorite failed', { templateName, status: response.status, error: errorData });
        throw new Error(errorData.message || `Failed to remove favorite: ${response.status}`);
      }
    } catch (error) {
      logger.error('Error removing favorite', { templateName, error });
      throw error;
    }
  }

  /**
   * Get all user favorites
   */
  async getUserFavorites(): Promise<TemplateFavorite[]> {
    try {
      const response = await fetch(this.baseUrl);

      if (!response.ok) {
        const errorData = await response.json();
        logger.error('Get favorites failed', { status: response.status, error: errorData });
        throw new Error(errorData.message || `Failed to get favorites: ${response.status}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      logger.error('Error getting favorites', { error });
      throw error;
    }
  }

  /**
   * Get favorite count
   */
  async getFavoriteCount(): Promise<number> {
    try {
      const response = await fetch(`${this.baseUrl}/count`);

      if (!response.ok) {
        const errorData = await response.json();
        logger.error('Get favorite count failed', { status: response.status, error: errorData });
        throw new Error(errorData.message || `Failed to get favorite count: ${response.status}`);
      }

      const result = await response.json();
      return result.data.count;
    } catch (error) {
      logger.error('Error getting favorite count', { error });
      throw error;
    }
  }

  /**
   * Get favorite status for multiple templates
   */
  async getFavoriteStatus(
    templates: Array<{ name: string; path: string }>
  ): Promise<Record<string, boolean>> {
    try {
      const response = await fetch(`${this.baseUrl}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ templates }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        logger.error('Get favorite status failed', { templates: templates.length, status: response.status, error: errorData });
        throw new Error(errorData.message || `Failed to get favorite status: ${response.status}`);
      }

      const result: FavoriteStatusResponse = await response.json();
      return result.data.favorites;
    } catch (error) {
      logger.error('Error getting favorite status', { templates: templates.length, error });
      throw error;
    }
  }
}

export const templateFavoriteApi = new TemplateFavoriteApiService();