// controllers/archiveController.ts
import { Request, Response } from 'express';
import { container } from '../container';
import logger from '../config/logger.config';

export class ArchiveController {
  /**
   * Archive a single document
   * POST /api/documents/archive/:id
   */
  async archiveDocument(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const documentId = Number.parseInt(req.params.id);

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (Number.isNaN(documentId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid document ID'
        });
      }

      // Get compression option from request body (default: true)
      const compress = req.body.compress !== false; // Default to true
      const compressionLevel = req.body.compressionLevel || 6; // Default: 6

      logger.info(`Archiving document ${documentId} for user ${userId} (compress: ${compress})`);

      const result = await container.archiveService.archiveDocument(
        documentId,
        userId,
        { compress, compressionLevel }
      );

      return res.status(200).json({
        success: true,
        message: 'Document archived successfully',
        data: result
      });
    } catch (error: any) {
      logger.error('Archive document error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to archive document',
        error: error.message
      });
    }
  }

  /**
   * Archive multiple documents
   * POST /api/documents/archive-batch
   */
  async archiveMultipleDocuments(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const { documentIds, compress = true, compressionLevel = 6 } = req.body;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (!documentIds || !Array.isArray(documentIds) || documentIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'documentIds array is required and must not be empty'
        });
      }

      logger.info(`Archiving ${documentIds.length} documents for user ${userId}`);

      const result = await container.archiveService.archiveMultipleDocuments(
        documentIds,
        userId,
        { compress, compressionLevel }
      );

      return res.status(200).json({
        success: true,
        message: `Archived ${result.success} documents successfully`,
        data: result
      });
    } catch (error: any) {
      logger.error('Archive multiple documents error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to archive documents',
        error: error.message
      });
    }
  }

  /**
   * Unarchive a document
   * POST /api/documents/unarchive/:id
   */
  async unarchiveDocument(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const documentId = Number.parseInt(req.params.id);

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (Number.isNaN(documentId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid document ID'
        });
      }

      logger.info(`Unarchiving document ${documentId} for user ${userId}`);

      const result = await container.archiveService.unarchiveDocument(documentId, userId);

      return res.status(200).json({
        success: true,
        message: 'Document unarchived successfully',
        data: result
      });
    } catch (error: any) {
      logger.error('Unarchive document error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to unarchive document',
        error: error.message
      });
    }
  }

 /**
   * Unarchive multiple documents
   * POST /api/documents/unarchive-batch
   */
  async unarchiveMultipleDocuments(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const { documentIds } = req.body;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (!documentIds || !Array.isArray(documentIds) || documentIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'documentIds array is required and must not be empty'
        });
      }

      logger.info(`Unarchiving ${documentIds.length} documents for user ${userId}`);

      const result = await container.archiveService.unarchiveMultipleDocuments(
        documentIds,
        userId
      );

      return res.status(200).json({
        success: true,
        message: `Unarchived ${result.success} documents successfully`,
        data: result
      });
    } catch (error: any) {
      logger.error('Unarchive multiple documents error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to unarchive documents',
        error: error.message
      });
    }
  }

  /**
   * Get list of archived documents
   * GET /api/documents/archived
   */
  async getArchivedDocuments(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const limit = req.query?.limit ? Number.parseInt(req.query.limit as string) : undefined;
      
      const documents = await container.archiveService.getArchivedDocuments(userId, limit);

      return res.status(200).json({
        success: true,
        data: documents
      });
    } catch (error: any) {
      logger.error('Get archived documents error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve archived documents',
        error: error.message
      });
    }
  }

  /**
   * Get archive statistics
   * GET /api/documents/archive-stats
   */
  async getArchiveStats(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const stats = await container.archiveService.getArchiveStats(userId);

      return res.status(200).json({
        success: true,
        data: stats
      });
    } catch (error: any) {
      logger.error('Get archive stats error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve archive statistics',
        error: error.message
      });
    }
  }

  /**
   * Download archived document (automatically decompressed)
   * GET /api/documents/archived/download/:id
   */
  async downloadArchivedDocument(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const documentId = Number.parseInt(req.params.id);

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (Number.isNaN(documentId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid document ID'
        });
      }

      const { content, document } = await container.archiveService.downloadArchivedDocument(
        documentId,
        userId
      );

      res.setHeader('Content-Type', document.mimeType);
      // Map mime types to extensions
      const mimeTypeMap: Record<string, string> = {
        'text/csv': '.csv',
        'application/vnd.ms-excel': '.xls',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
        'application/msword': '.doc',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx'
      };
      
      const ext = mimeTypeMap[document.mimeType] || '.docx';
      const filename = document.documentName.toLowerCase().endsWith(ext)
        ? document.documentName
        : `${document.documentName}${ext}`;

      res.setHeader('Content-Type', document.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(content);
    } catch (error: any) {
      logger.error('Download archived document error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to download archived document',
        error: error.message
      });
    }
  }

  /**
   * Archive old documents based on age
   * POST /api/documents/archive-old
   */
  async archiveOldDocuments(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const { olderThanDays = 30, compress = true, compressionLevel = 6 } = req.body;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (typeof olderThanDays !== 'number' || olderThanDays < 1) {
        return res.status(400).json({
          success: false,
          message: 'olderThanDays must be a positive number'
        });
      }

      logger.info(`Archiving documents older than ${olderThanDays} days for user ${userId}`);

      const result = await container.archiveService.archiveOldDocuments(
        userId,
        olderThanDays,
        { compress, compressionLevel }
      );

      return res.status(200).json({
        success: true,
        message: `Archived ${result.archivedCount} old documents`,
        data: result
      });
    } catch (error: any) {
      logger.error('Archive old documents error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to archive old documents',
        error: error.message
      });
    }
  }
}

export default new ArchiveController();
