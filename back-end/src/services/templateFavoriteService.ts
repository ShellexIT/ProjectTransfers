// services/templateFavoriteService.ts
import { DocumentRepository } from '../repositories/documentRepository';

export interface TemplateFavorite {
  id: number;
  userId: number;
  templateName: string;
  templatePath: string;
  createdAt: Date;
}

export class TemplateFavoriteService {
  constructor(private readonly documentRepository: DocumentRepository) {}

  /**
   * Add a template to user's favorites
   */
  public async addFavorite(
    userId: number,
    templateName: string,
    templatePath: string
  ): Promise<TemplateFavorite> {
    try {
      const favorite = await this.documentRepository.addTemplateFavorite(
        userId,
        templateName,
        templatePath
      );
      return favorite;
    } catch (error: any) {
      if (error.message === 'Template already in favorites') {
        throw error;
      }
      throw new Error(`Failed to add favorite: ${error.message}`);
    }
  }

  /**
   * Remove a template from user's favorites
   */
  public async removeFavorite(
    userId: number,
    templateName: string,
    templatePath: string
  ): Promise<{ success: boolean }> {
    try {
      const removed = await this.documentRepository.removeTemplateFavorite(
        userId,
        templateName,
        templatePath
      );

      if (!removed) {
        throw new Error('Favorite not found');
      }

      return { success: true };
    } catch (error: any) {
      throw new Error(`Failed to remove favorite: ${error.message}`);
    }
  }

  /**
   * Get all favorite templates for a user
   */
  public async getUserFavorites(userId: number): Promise<TemplateFavorite[]> {
    return await this.documentRepository.getUserTemplateFavorites(userId);
  }

  /**
   * Check if a template is favorited by a user
   */
  public async isFavorite(
    userId: number,
    templateName: string,
    templatePath: string
  ): Promise<boolean> {
    return await this.documentRepository.isTemplateFavorite(
      userId,
      templateName,
      templatePath
    );
  }

  /**
   * Toggle favorite status (add if not exists, remove if exists)
   */
  public async toggleFavorite(
    userId: number,
    templateName: string,
    templatePath: string
  ): Promise<{ isFavorite: boolean }> {
    const isFav = await this.isFavorite(userId, templateName, templatePath);

    if (isFav) {
      await this.removeFavorite(userId, templateName, templatePath);
      return { isFavorite: false };
    } else {
      await this.addFavorite(userId, templateName, templatePath);
      return { isFavorite: true };
    }
  }

  /**
   * Get favorite count for user
   */
  public async getFavoriteCount(userId: number): Promise<number> {
    return await this.documentRepository.getTemplateFavoriteCount(userId);
  }

  /**
   * Get favorite status for multiple templates
   */
  public async getFavoriteStatus(
    userId: number,
    templates: Array<{ name: string; path: string }>
  ): Promise<Record<string, boolean>> {
    return await this.documentRepository.getTemplateFavoriteStatus(
      userId,
      templates
    );
  }
}