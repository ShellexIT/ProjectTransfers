// controllers/documentController.ts
import { Request, Response } from 'express';
import { container } from '../container';
import type { MulterFile } from '../types/express-multer';
import type { DataFetchingErrorResponse, DataFetchingDeleteResponse } from '../types/dataFetching';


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

      // Check MAX_DOCUMENTS_PER_USER limit (0 = unlimited, admin bypass)
      if (!isInternalService) {
        const maxDocsSetting = await container.systemSettingsService.getSetting('MAX_DOCUMENTS_PER_USER');
        const maxDocs = Number(maxDocsSetting);
        if (maxDocs > 0) {
          const userRole = (req as any).userRole;
          if (userRole !== 'admin' && userRole !== 'superadmin') {
            const currentCount = await container.documentRepository.countUserDocuments(userId);
            if (currentCount >= maxDocs) {
              return res.status(507).json({
                success: false,
                errorCode: 'DOCUMENT_LIMIT_REACHED',
                message: `You have reached the maximum of ${maxDocs} document${maxDocs === 1 ? '' : 's'} allowed per user. Please delete some documents before creating new ones.`
              });
            }
          }
        }
      }

      console.info(`Storing document for user ${userId}: ${documentName}`);

      const parsedProjectId = projectId ? Number.parseInt(projectId) : null;
      const parsedParentId = parentId ? Number.parseInt(parentId) : null;

      const document = await container.documentService.storeGeneratedDocument(
        userId,
        documentName,
        Number.isNaN(parsedProjectId) ? null : parsedProjectId,
        Number.isNaN(parsedParentId) ? null : parsedParentId,
        file.buffer,
        file.mimetype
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

      if (Number.isNaN(documentId) || !Number.isInteger(documentId) || documentId <= 0) {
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

  /**
   * Delete multiple documents
   * DELETE /api/documents/delete-batch
   */
  async deleteMultipleDocuments(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const { documentIds } = req.body;

      console.log('=== DELETE BATCH REQUEST ===');
      console.log('Request body:', req.body);
      console.log('documentIds:', documentIds);
      console.log('documentIds type:', typeof documentIds);
      console.log('documentIds is array:', Array.isArray(documentIds));

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (!documentIds || !Array.isArray(documentIds) || documentIds.length === 0) {
        console.log('Validation failed: documentIds is invalid');
        console.log('documentIds:', documentIds);
        console.log('Is array:', Array.isArray(documentIds));
        console.log('Length:', documentIds?.length);
        return res.status(400).json({
          success: false,
          message: 'documentIds array is required and must not be empty'
        });
      }

      // Validate all IDs are numbers
      const invalidIds = documentIds.filter(id => typeof id !== 'number' || id <= 0);
      if (invalidIds.length > 0) {
        console.log('Validation failed: invalid IDs found');
        console.log('Invalid IDs:', invalidIds);
        return res.status(400).json({
          success: false,
          message: 'All document IDs must be positive numbers'
        });
      }

      console.info(`Deleting ${documentIds.length} documents for user ${userId}`);

      const result = await container.documentService.deleteMultipleDocuments(
        documentIds,
        userId
      );

      return res.status(200).json({
        success: true,
        message: `Deleted ${result.success} documents successfully`,
        data: result
      });
    } catch (error: any) {
      console.error('Delete multiple documents error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete documents',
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

  // Get unseen shared documents for the current user
  async getUnseenShares(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const shares = await container.documentRepository.getUnseenSharedDocuments(userId);

      return res.status(200).json({
        success: true,
        data: shares
      });
    } catch (error: any) {
      console.error('Get unseen shares error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve unseen shares',
        error: error.message
      });
    }
  }

  // Mark all unseen shares as seen for the current user
  async markSharesAsSeen(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      await container.documentRepository.markSharedDocumentsAsSeen(userId);

      return res.status(200).json({
        success: true,
        message: 'Shares marked as seen'
      });
    } catch (error: any) {
      console.error('Mark shares as seen error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to mark shares as seen',
        error: error.message
      });
    }
  }

  // Download template file from data-fetching service
  async downloadTemplate(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const { filename, relative_path } = req.query;

      if (!filename || typeof filename !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'Filename is required'
        });
      }

      console.info(`[Download Template] User ${userId} downloading: ${filename}`);

      // Make request to data-fetching service using shared utility
      const { requestToDataFetching } = await import('../utils/dataFetchingClient');
      const response = await requestToDataFetching(
        '/download-doc',
        'GET',
        {
          filename,
          relative_path: typeof relative_path === 'string' ? relative_path : undefined
        }
      );

      if (!response.ok) {
        // Handle error from data-fetching service
        const errorData = await response.json() as DataFetchingErrorResponse;
        console.warn(`[Download Template] Failed: ${errorData.error}`);
        return res.status(response.status).json({
          success: false,
          message: errorData.error || 'Failed to download template'
        });
      }

      // Stream file back to client
      const buffer = Buffer.from(await response.arrayBuffer());

      // Set appropriate headers for Word document download
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', buffer.length.toString());

      return res.send(buffer);
    } catch (error: any) {
      console.error('[Download Template] Error:', error);

      // Handle network errors (service unreachable)
      if (error.code === 'ECONNREFUSED' || error.message?.includes('fetch failed')) {
        return res.status(502).json({
          success: false,
          message: 'Data-fetching service is unavailable'
        });
      }

      return res.status(500).json({
        success: false,
        message: 'Failed to download template',
        error: error.message
      });
    }
  }

  // Delete template file via data-fetching service
  async deleteTemplate(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      const { filename, relative_path } = req.query;

      if (!filename || typeof filename !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'Filename is required'
        });
      }

      console.info(`[Delete Template] User ${userId} deleting: ${filename}`);

      // Make DELETE request to data-fetching service using shared utility
      const { requestToDataFetching } = await import('../utils/dataFetchingClient');
      const response = await requestToDataFetching(
        '/delete-doc',
        'DELETE',
        {
          filename,
          relative_path: typeof relative_path === 'string' ? relative_path : undefined
        }
      );

      if (!response.ok) {
        // Handle error from data-fetching service
        const errorData = await response.json() as DataFetchingErrorResponse;
        console.warn(`[Delete Template] Failed: ${errorData.error}`);
        return res.status(response.status).json({
          success: false,
          message: errorData.error || 'Failed to delete template'
        });
      }

      // Return success response
      const deleteData = await response.json() as DataFetchingDeleteResponse;
      console.info(`[Delete Template] Success: ${deleteData.filename}`);

      return res.status(200).json({
        success: true,
        message: 'Template deleted successfully',
        data: {
          filename: deleteData.filename,
          path: deleteData.path
        }
      });
    } catch (error: any) {
      console.error('[Delete Template] Error:', error);

      // Handle network errors (service unreachable)
      if (error.code === 'ECONNREFUSED' || error.message?.includes('fetch failed')) {
        return res.status(502).json({
          success: false,
          message: 'Data-fetching service is unavailable'
        });
      }

      return res.status(500).json({
        success: false,
        message: 'Failed to delete template',
        error: error.message
      });
    }
  }

  /**
 * Move a document to a different folder
 * PATCH /api/documents/:id/move
 */
  async moveDocument(req: Request, res: Response) {
    try {
      const userId = (req as any).userId;
      const documentId = Number.parseInt(req.params.id);
      const { projectId } = req.body;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized'
        });
      }

      if (!documentId || Number.isNaN(documentId) || documentId <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid document ID'
        });
      }

      // Parse projectId (can be null for root/General folder)
      const newProjectId = projectId ? Number.parseInt(projectId) : null;


      const movedDocument = await container.documentService.moveDocument(
        documentId,
        userId,
        newProjectId
      );

      if (!movedDocument) {
        return res.status(404).json({
          success: false,
          message: 'Document not found or you do not have permission'
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Document moved successfully',
        data: {
          id: movedDocument.id,
          documentName: movedDocument.documentName,
          projectId: movedDocument.projectId
        }
      });
    } catch (error: any) {
      console.error('Move document error:', error); // ← this was the missing line
      return res.status(500).json({
        success: false,
        message: 'Failed to move document',
        error: error.message
      });
    }
  }

}

export default new DocumentController();