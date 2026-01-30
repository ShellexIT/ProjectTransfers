// controllers/templateFavoriteController.ts
import { Request, Response } from 'express';
import { container } from '../container';

export class TemplateFavoriteController {
  /**
   * Add template to favorites
   * POST /api/documents/templates/favorites
   */
  async addFavorite(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const { templateName, templatePath } = req.body;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (!templateName || !templatePath) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: templateName and templatePath'
        });
      }

      console.info(`Adding template favorite for user ${userId}: ${templateName}`);

      const favorite = await container.templateFavoriteService.addFavorite(
        userId,
        templateName,
        templatePath
      );

      return res.status(201).json({
        success: true,
        message: 'Template added to favorites',
        data: favorite
      });
    } catch (error: any) {
      console.error('Add favorite error:', error);

      if (error.message === 'Template already in favorites') {
        return res.status(409).json({
          success: false,
          message: error.message
        });
      }

      return res.status(500).json({
        success: false,
        message: 'Failed to add favorite',
        error: error.message
      });
    }
  }

  /**
   * Remove template from favorites
   * DELETE /api/documents/templates/favorites
   */
  async removeFavorite(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const { templateName, templatePath } = req.body;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (!templateName || !templatePath) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: templateName and templatePath'
        });
      }

      console.info(`Removing template favorite for user ${userId}: ${templateName}`);

      await container.templateFavoriteService.removeFavorite(
        userId,
        templateName,
        templatePath
      );

      return res.status(200).json({
        success: true,
        message: 'Template removed from favorites'
      });
    } catch (error: any) {
      console.error('Remove favorite error:', error);

      if (error.message.includes('Favorite not found')) {
        return res.status(404).json({
          success: false,
          message: 'Favorite not found'
        });
      }

      return res.status(500).json({
        success: false,
        message: 'Failed to remove favorite',
        error: error.message
      });
    }
  }

  /**
   * Toggle favorite status
   * POST /api/documents/templates/favorites/toggle
   */
  async toggleFavorite(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const { templateName, templatePath } = req.body;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (!templateName || !templatePath) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: templateName and templatePath'
        });
      }

      console.info(`Toggling template favorite for user ${userId}: ${templateName}`);

      const result = await container.templateFavoriteService.toggleFavorite(
        userId,
        templateName,
        templatePath
      );

      return res.status(200).json({
        success: true,
        message: result.isFavorite
          ? 'Template added to favorites'
          : 'Template removed from favorites',
        data: { isFavorite: result.isFavorite }
      });
    } catch (error: any) {
      console.error('Toggle favorite error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to toggle favorite',
        error: error.message
      });
    }
  }

  /**
   * Get all user favorites
   * GET /api/documents/templates/favorites
   */
  async getUserFavorites(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const favorites = await container.templateFavoriteService.getUserFavorites(userId);

      return res.status(200).json({
        success: true,
        data: favorites
      });
    } catch (error: any) {
      console.error('Get favorites error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve favorites',
        error: error.message
      });
    }
  }

  /**
   * Get favorite count
   * GET /api/documents/templates/favorites/count
   */
  async getFavoriteCount(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const count = await container.templateFavoriteService.getFavoriteCount(userId);

      return res.status(200).json({
        success: true,
        data: { count }
      });
    } catch (error: any) {
      console.error('Get favorite count error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve favorite count',
        error: error.message
      });
    }
  }

  /**
   * Check favorite status for multiple templates
   * POST /api/documents/templates/favorites/status
   */
  async getFavoriteStatus(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const { templates } = req.body;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (!templates || !Array.isArray(templates)) {
        return res.status(400).json({
          success: false,
          message: 'Missing or invalid templates array'
        });
      }

      const statusMap = await container.templateFavoriteService.getFavoriteStatus(
        userId,
        templates
      );

      return res.status(200).json({
        success: true,
        data: { favorites: statusMap }
      });
    } catch (error: any) {
      console.error('Get favorite status error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve favorite status',
        error: error.message
      });
    }
  }
}

export default new TemplateFavoriteController();