// controllers/documentController.ts
import { Request, Response } from 'express';
import { container } from '../container';
import type { MulterFile } from '../types/express-multer';


export class DocumentController {
  async storeDocument(req: Request, res: Response) {
    try {
      // Get user from session -> Changed from req.session?.userId to req.userId
      const userId = req.body.userId ? Number.parseInt(req.body.userId) : (req as any).userId;

      const isInternalService = req.headers['x-internal-service'] === 'document-creation-service';


      if (!userId && !isInternalService) {
        console.warn('Unauthorized document storage attempt');
        return res.status(401).json({
          success: false,
          message: 'Unauthorized - no session found'
        });
      }

      const file = req.file as MulterFile;
      if (!file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded'
        });
      }

      const { documentName, projectId, parentId } = req.body;

      if (!documentName) {
        return res.status(400).json({
          success: false,
          message: 'Document name is required'
        });
      }

      console.info(`Storing document for user ${userId}: ${documentName}`);

      const parsedProjectId = projectId ? Number.parseInt(projectId) : null;
      const parsedParentId = parentId ? Number.parseInt(parentId) : null;

      const document = await container.documentService.storeGeneratedDocument(
        userId,
        documentName,
        Number.isNaN(parsedProjectId) ? null : parsedProjectId,
        Number.isNaN(parsedParentId) ? null : parsedParentId,
        file.buffer
      );

      console.info(` Document stored successfully: ${document.id}`);

      return res.status(201).json({
        success: true,
        message: 'Document stored successfully',
        data: {
          documentId: document.id,
          documentName: document.documentName
        }
      });
    } catch (error: any) {
      console.error('Document storage error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to store document',
        error: error.message
      });
    }
  }

  async getUserDocuments(req: Request, res: Response) {
    try {
      // Changed from req.session?.userId to req.userId
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const limit = req.query?.limit ? Number.parseInt(req.query.limit as string) : undefined;
      const documents = await container.documentService.getUserDocuments(userId, limit);

      return res.status(200).json({
        success: true,
        data: documents
      });
    } catch (error: any) {
      console.error('Get documents error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve documents',
        error: error.message
      });
    }
  }

 async downloadDocument(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const documentId = Number.parseInt(req.params.id);

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const document = await container.documentService.getDocument(documentId, userId);

      if (!document?.fileContent) {
        return res.status(404).json({
          success: false,
          message: 'Document not found'
        });
      }

      // Fix: Check if documentName already ends with .docx
      const filename = document.documentName.endsWith('.docx') 
        ? document.documentName 
        : `${document.documentName}.docx`;

      res.setHeader('Content-Type', document.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(document.fileContent);
    } catch (error: any) {
      console.error('Download document error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to download document',
        error: error.message
      });
    }
  }

  async deleteDocument(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const documentId = Number(req.params.id);

      if (!userId || typeof userId !== 'number' || userId <= 0) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized - invalid user ID'
        });
      }

      if (isNaN(documentId) || !Number.isInteger(documentId) || documentId <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid document ID'
        });
      }
      const document = await container.documentService.deleteDocument(documentId, userId);

      if (!document) {
        console.warn(`Delete failed: Document ${documentId} cannot be deleted for user ${userId}`);
        return res.status(404).json({
          success: false,
          message: 'Document not found or you do not have permission'
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Document deleted!',
        data: {
          id: document.id,
          documentName: document.documentName,
          fileSize: document.fileSize,
          deletedAt: new Date().toISOString()
        }
      });

    } catch (error: any) {
      console.error('Delete document error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete document',
        error: error.message
      });
    }
  }

  async getDashboardStats(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const stats = await container.documentService.getDashboardStats(userId);

      return res.status(200).json({
        success: true,
        data: stats
      });
    } catch (error: any) {
      console.error('Get dashboard stats error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve dashboard stats',
        error: error.message
      });
    }
  }
  // Share document with multiple users
  async shareDocument(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const { documentId, userIds } = req.body;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (!documentId || !userIds || !Array.isArray(userIds) || userIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Document ID and user IDs are required'
        });
      }

      // Share with each user
      const sharePromises = userIds.map(sharedWithUserId =>
        container.documentRepository.shareDocument(documentId, userId, sharedWithUserId)
      );

      await Promise.all(sharePromises);

      return res.status(200).json({
        success: true,
        message: `Document shared with ${userIds.length} user(s)`
      });
    } catch (error: any) {
      console.error('Share document error:', error);
      return res.status(500).json({
        success: false,
        message: error.message || 'Failed to share document',
        error: error.message
      });
    }
  }

  // Get documents shared with current user
  async getSharedDocuments(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const limit = req.query?.limit ? Number.parseInt(req.query.limit as string) : undefined;
      const documents = await container.documentRepository.getSharedDocuments(userId, limit);

      return res.status(200).json({
        success: true,
        data: documents
      });
    } catch (error: any) {
      console.error('Get shared documents error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve shared documents',
        error: error.message
      });
    }
  }


}

export default new DocumentController();