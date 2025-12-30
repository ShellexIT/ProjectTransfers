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

      const { documentName } = req.body;

      if (!documentName) {
        return res.status(400).json({
          success: false,
          message: 'Document name is required'
        });
      }

      console.info(`Storing document for user ${userId}: ${documentName}`);

      const document = await container.documentService.storeGeneratedDocument(
        userId,
        documentName,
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
      // Changed from req.session?.userId to req.userId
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

      res.setHeader('Content-Type', document.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${document.documentName}.docx"`);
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

  async getUserDocumentCount(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const count = await container.documentService.getDocumentCount(userId);

      return res.status(200).json({
        success: true,
        data: { count }
      });
    } catch (error: any) {
      console.error('Get document count error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve document count',
        error: error.message
      });
    }
  }
}

export default new DocumentController();