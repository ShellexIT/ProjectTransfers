// services/templateFavoriteApi.ts
// Frontend API service for template favorites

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
        console.error('Toggle favorite failed:', errorData);
        throw new Error(errorData.message || `Failed to toggle favorite: ${response.status}`);
      }

      const result: FavoriteToggleResponse = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error toggling favorite:', error);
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
        console.error('Add favorite failed:', errorData);
        throw new Error(errorData.message || `Failed to add favorite: ${response.status}`);
      }
    } catch (error) {
      console.error('Error adding favorite:', error);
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
        console.error('Remove favorite failed:', errorData);
        throw new Error(errorData.message || `Failed to remove favorite: ${response.status}`);
      }
    } catch (error) {
      console.error('Error removing favorite:', error);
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
        console.error('Get favorites failed:', errorData);
        throw new Error(errorData.message || `Failed to get favorites: ${response.status}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error getting favorites:', error);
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
        console.error('Get favorite count failed:', errorData);
        throw new Error(errorData.message || `Failed to get favorite count: ${response.status}`);
      }

      const result = await response.json();
      return result.data.count;
    } catch (error) {
      console.error('Error getting favorite count:', error);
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
        console.error('Get favorite status failed:', errorData);
        throw new Error(errorData.message || `Failed to get favorite status: ${response.status}`);
      }

      const result: FavoriteStatusResponse = await response.json();
      return result.data.favorites;
    } catch (error) {
      console.error('Error getting favorite status:', error);
      throw error;
    }
  }

  /**
   * Helper: Create a unique key for template
   */
  createTemplateKey(templateName: string, templatePath: string): string {
    return `${templatePath}/${templateName}`;
  }
}

export const templateFavoriteApi = new TemplateFavoriteApiService();