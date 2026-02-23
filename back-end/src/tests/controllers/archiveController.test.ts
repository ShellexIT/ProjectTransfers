// tests/controllers/archiveController.test.ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ArchiveController } from '../../controllers/archiveController';
import type { Request, Response } from 'express';

// Mock the container
vi.mock('../../container', () => ({
  container: {
    archiveService: {
      archiveDocument: vi.fn(),
      archiveMultipleDocuments: vi.fn(),
      unarchiveDocument: vi.fn(),
      unarchiveMultipleDocuments: vi.fn(),
      getArchivedDocuments: vi.fn(),
      getArchiveStats: vi.fn(),
      downloadArchivedDocument: vi.fn(),
      archiveOldDocuments: vi.fn(),
    },
  },
}));

import { container } from '../../container';

describe('ArchiveController', () => {
  let archiveController: ArchiveController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;

  beforeEach(() => {
    archiveController = new ArchiveController();
    mockRequest = {
      params: {},
      body: {},
      query: {},
    };
    mockResponse = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
      setHeader: vi.fn().mockReturnThis(),
    };
    vi.clearAllMocks();
  });

  describe('archiveDocument', () => {
    it('should archive a document successfully', async () => {
      mockRequest.params = { id: '1' };
      mockRequest.body = { compress: true, compressionLevel: 6 };
      (mockRequest as any).userId = 1;

      vi.mocked(container.archiveService.archiveDocument).mockResolvedValue({
        success: true,
        originalSize: 1000,
        compressedSize: 300,
        compressionRatio: 70,
      });

      await archiveController.archiveDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: 'Document archived successfully',
        data: {
          success: true,
          originalSize: 1000,
          compressedSize: 300,
          compressionRatio: 70,
        },
      });
    });

    it('should return 401 if user not authenticated', async () => {
      mockRequest.params = { id: '1' };

      await archiveController.archiveDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Unauthorized',
      });
    });

    it('should return 400 for invalid document ID', async () => {
      mockRequest.params = { id: 'invalid' };
      (mockRequest as any).userId = 1;

      await archiveController.archiveDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Invalid document ID',
      });
    });

    it('should handle errors', async () => {
      mockRequest.params = { id: '1' };
      (mockRequest as any).userId = 1;

      vi.mocked(container.archiveService.archiveDocument).mockRejectedValue(
        new Error('Archive failed')
      );

      await archiveController.archiveDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Failed to archive document',
        error: 'Archive failed',
      });
    });
  });

  describe('archiveMultipleDocuments', () => {
    it('should archive multiple documents successfully', async () => {
      mockRequest.body = { documentIds: [1, 2, 3], compress: true };
      (mockRequest as any).userId = 1;

      vi.mocked(container.archiveService.archiveMultipleDocuments).mockResolvedValue({
        success: 3,
        failed: 0,
        results: [],
      });

      await archiveController.archiveMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Archived 3 documents successfully',
        })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      mockRequest.body = { documentIds: [1, 2, 3] };

      await archiveController.archiveMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
    });

    it('should return 400 if documentIds is missing', async () => {
      mockRequest.body = {};
      (mockRequest as any).userId = 1;

      await archiveController.archiveMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 if documentIds is empty', async () => {
      mockRequest.body = { documentIds: [] };
      (mockRequest as any).userId = 1;

      await archiveController.archiveMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });
  });

  describe('unarchiveDocument', () => {
    it('should unarchive a document successfully', async () => {
      mockRequest.params = { id: '1' };
      (mockRequest as any).userId = 1;

      vi.mocked(container.archiveService.unarchiveDocument).mockResolvedValue({
        success: true,
        decompressed: true,
      });

      await archiveController.unarchiveDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: 'Document unarchived successfully',
        data: { success: true, decompressed: true },
      });
    });

    it('should return 401 if user not authenticated', async () => {
      mockRequest.params = { id: '1' };

      await archiveController.unarchiveDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
    });
  });

  describe('unarchiveMultipleDocuments', () => {
    it('should unarchive multiple documents successfully', async () => {
      mockRequest.body = { documentIds: [1, 2, 3] };
      (mockRequest as any).userId = 1;

      vi.mocked(container.archiveService.unarchiveMultipleDocuments).mockResolvedValue({
        success: 3,
        failed: 0,
        results: [],
      });

      await archiveController.unarchiveMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.archiveService.unarchiveMultipleDocuments).toHaveBeenCalledWith(
        [1, 2, 3],
        1
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Unarchived 3 documents successfully',
        })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      mockRequest.body = { documentIds: [1, 2] };

      await archiveController.unarchiveMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Unauthorized',
      });
    });

    it('should return 400 if documentIds is missing', async () => {
      mockRequest.body = {};
      (mockRequest as any).userId = 1;

      await archiveController.unarchiveMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'documentIds array is required and must not be empty',
      });
    });

    it('should return 400 if documentIds is empty', async () => {
      mockRequest.body = { documentIds: [] };
      (mockRequest as any).userId = 1;

      await archiveController.unarchiveMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'documentIds array is required and must not be empty',
      });
    });

    it('should handle errors from the service', async () => {
      mockRequest.body = { documentIds: [1, 2] };
      (mockRequest as any).userId = 1;

      vi.mocked(container.archiveService.unarchiveMultipleDocuments).mockRejectedValue(
        new Error('Unarchive failed')
      );

      await archiveController.unarchiveMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Failed to unarchive documents',
        error: 'Unarchive failed',
      });
    });
  });

  describe('getArchivedDocuments', () => {
    it('should get archived documents successfully', async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = { limit: '10' };

      const mockDocuments = [
        {
          id: 1,
          userId: 1,
          documentName: 'test.docx',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSize: 100,
          createdAt: new Date(),
          archived: true,
          archivedAt: new Date(),
          isCompressed: true,
        },
      ];

      vi.mocked(container.archiveService.getArchivedDocuments).mockResolvedValue(
        mockDocuments
      );

      await archiveController.getArchivedDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: mockDocuments,
      });
    });

    it('should return 401 if user not authenticated', async () => {
      await archiveController.getArchivedDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
    });
  });

  describe('getArchiveStats', () => {
    it('should get archive statistics successfully', async () => {
      (mockRequest as any).userId = 1;

      const mockStats = {
        totalArchived: 10,
        totalArchivedSize: 1000,
        totalCompressedSize: 300,
        compressionRatio: 70,
      };

      vi.mocked(container.archiveService.getArchiveStats).mockResolvedValue(mockStats);

      await archiveController.getArchiveStats(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: mockStats,
      });
    });

    it('should return 401 if user not authenticated', async () => {
      await archiveController.getArchiveStats(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
    });
  });

  describe('downloadArchivedDocument', () => {
    it('should download archived document successfully', async () => {
      mockRequest.params = { id: '1' };
      (mockRequest as any).userId = 1;

      const mockContent = Buffer.from('test content');
      const mockDocument = {
        id: 1,
        userId: 1,
        documentName: 'test',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 12,
        createdAt: new Date(),
      };

      vi.mocked(container.archiveService.downloadArchivedDocument).mockResolvedValue({
        content: mockContent,
        document: mockDocument,
      });

      await archiveController.downloadArchivedDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        mockDocument.mimeType
      );
      expect(mockResponse.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        'attachment; filename="test.docx"'
      );
      expect(mockResponse.send).toHaveBeenCalledWith(mockContent);
    });

    it('should return 401 if user not authenticated', async () => {
      mockRequest.params = { id: '1' };

      await archiveController.downloadArchivedDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
    });
  });

  describe('archiveOldDocuments', () => {
    it('should archive old documents successfully', async () => {
      mockRequest.body = { olderThanDays: 30, compress: true };
      (mockRequest as any).userId = 1;

      vi.mocked(container.archiveService.archiveOldDocuments).mockResolvedValue({
        archivedCount: 5,
        totalSizeReduced: 500,
      });

      await archiveController.archiveOldDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: 'Archived 5 old documents',
        data: { archivedCount: 5, totalSizeReduced: 500 },
      });
    });

    it('should return 401 if user not authenticated', async () => {
      mockRequest.body = { olderThanDays: 30 };

      await archiveController.archiveOldDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
    });

    it('should return 400 for invalid olderThanDays', async () => {
      mockRequest.body = { olderThanDays: -1 };
      (mockRequest as any).userId = 1;

      await archiveController.archiveOldDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });
  });
});
