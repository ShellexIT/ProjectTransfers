// tests/services/archiveService.test.ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ArchiveService } from '../../services/archiveService';
import { DocumentRepository } from '../../repositories/documentRepository';
import { gzip, gunzip } from 'zlib';
import { promisify } from 'util';

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

describe('ArchiveService', () => {
  let archiveService: ArchiveService;
  let mockDocumentRepository: any;

  beforeEach(() => {
    mockDocumentRepository = {
      getDocument: vi.fn(),
      archiveDocument: vi.fn(),
      unarchiveDocument: vi.fn(),
      isDocumentCompressed: vi.fn(),
      getArchivedDocuments: vi.fn(),
      getArchiveStats: vi.fn(),
      getOldDocuments: vi.fn(),
    };
    archiveService = new ArchiveService(mockDocumentRepository);
  });

  describe('archiveDocument', () => {
    it('should archive a document with compression', async () => {
      const mockDocument = {
        id: 1,
        userId: 1,
        documentName: 'test.docx',
        fileContent: Buffer.from('test content'),
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 12,
        createdAt: new Date(),
      };

      mockDocumentRepository.getDocument.mockResolvedValue(mockDocument);
      mockDocumentRepository.archiveDocument.mockResolvedValue(undefined);

      const result = await archiveService.archiveDocument(1, 1, {
        compress: true,
        compressionLevel: 6,
      });

      expect(result.success).toBe(true);
      expect(result.originalSize).toBe(12);
      expect(result.compressedSize).toBeDefined();
      expect(result.compressionRatio).toBeDefined();
      expect(mockDocumentRepository.archiveDocument).toHaveBeenCalledWith(
        1,
        1,
        expect.any(Buffer),
        true,
        expect.any(Number)
      );
    });

    it('should archive a document without compression', async () => {
      const mockDocument = {
        id: 1,
        userId: 1,
        documentName: 'test.docx',
        fileContent: Buffer.from('test content'),
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 12,
        createdAt: new Date(),
      };

      mockDocumentRepository.getDocument.mockResolvedValue(mockDocument);
      mockDocumentRepository.archiveDocument.mockResolvedValue(undefined);

      const result = await archiveService.archiveDocument(1, 1, {
        compress: false,
      });

      expect(result.success).toBe(true);
      expect(result.originalSize).toBe(12);
      expect(result.compressedSize).toBeUndefined();
      expect(result.compressionRatio).toBeUndefined();
      expect(mockDocumentRepository.archiveDocument).toHaveBeenCalledWith(
        1,
        1,
        expect.any(Buffer),
        false,
        undefined
      );
    });

    it('should throw error if document not found', async () => {
      mockDocumentRepository.getDocument.mockResolvedValue(null);

      await expect(
        archiveService.archiveDocument(1, 1)
      ).rejects.toThrow('Failed to archive document: Document not found');
    });

    it('should throw error if document has no content', async () => {
      mockDocumentRepository.getDocument.mockResolvedValue({
        id: 1,
        userId: 1,
        documentName: 'test.docx',
        fileContent: null,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 12,
        createdAt: new Date(),
      });

      await expect(
        archiveService.archiveDocument(1, 1)
      ).rejects.toThrow('Failed to archive document: Document has no content');
    });
  });

  describe('archiveMultipleDocuments', () => {
    it('should archive multiple documents successfully', async () => {
      const mockDocument = {
        id: 1,
        userId: 1,
        documentName: 'test.docx',
        fileContent: Buffer.from('test content'),
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 12,
        createdAt: new Date(),
      };

      mockDocumentRepository.getDocument.mockResolvedValue(mockDocument);
      mockDocumentRepository.archiveDocument.mockResolvedValue(undefined);

      const result = await archiveService.archiveMultipleDocuments([1, 2, 3], 1);

      expect(result.success).toBe(3);
      expect(result.failed).toBe(0);
      expect(result.results).toHaveLength(3);
    });

    it('should handle mixed success and failure', async () => {
      mockDocumentRepository.getDocument
        .mockResolvedValueOnce({
          id: 1,
          userId: 1,
          documentName: 'test.docx',
          fileContent: Buffer.from('test content'),
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSize: 12,
          createdAt: new Date(),
        })
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 3,
          userId: 1,
          documentName: 'test3.docx',
          fileContent: Buffer.from('test content 3'),
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSize: 14,
          createdAt: new Date(),
        });

      mockDocumentRepository.archiveDocument.mockResolvedValue(undefined);

      const result = await archiveService.archiveMultipleDocuments([1, 2, 3], 1);

      expect(result.success).toBe(2);
      expect(result.failed).toBe(1);
      expect(result.results).toHaveLength(3);
    });
  });

  describe('unarchiveDocument', () => {
    it('should unarchive a compressed document', async () => {
      const originalContent = Buffer.from('test content');
      const compressedContent = await gzipAsync(originalContent);

      mockDocumentRepository.getDocument.mockResolvedValue({
        id: 1,
        userId: 1,
        documentName: 'test.docx',
        fileContent: compressedContent,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: originalContent.length,
        createdAt: new Date(),
        archived: true,
        isCompressed: true,
      });

      mockDocumentRepository.isDocumentCompressed.mockResolvedValue(true);
      mockDocumentRepository.unarchiveDocument.mockResolvedValue(undefined);

      const result = await archiveService.unarchiveDocument(1, 1);

      expect(result.success).toBe(true);
      expect(result.decompressed).toBe(true);
    });

    it('should unarchive an uncompressed document', async () => {
      mockDocumentRepository.getDocument.mockResolvedValue({
        id: 1,
        userId: 1,
        documentName: 'test.docx',
        fileContent: Buffer.from('test content'),
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 12,
        createdAt: new Date(),
        archived: true,
        isCompressed: false,
      });

      mockDocumentRepository.isDocumentCompressed.mockResolvedValue(false);
      mockDocumentRepository.unarchiveDocument.mockResolvedValue(undefined);

      const result = await archiveService.unarchiveDocument(1, 1);

      expect(result.success).toBe(true);
      expect(result.decompressed).toBe(false);
    });

    it('should throw error if document not found', async () => {
      mockDocumentRepository.getDocument.mockResolvedValue(null);

      await expect(
        archiveService.unarchiveDocument(1, 1)
      ).rejects.toThrow('Failed to unarchive document: Document not found');
    });

    it('should throw error if decompression fails', async () => {
      mockDocumentRepository.getDocument.mockResolvedValue({
        id: 1,
        userId: 1,
        documentName: 'test.docx',
        fileContent: Buffer.from('invalid gzip data'),
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 17,
        createdAt: new Date(),
        archived: true,
        isCompressed: true,
      });

      mockDocumentRepository.isDocumentCompressed.mockResolvedValue(true);

      await expect(
        archiveService.unarchiveDocument(1, 1)
      ).rejects.toThrow('Failed to unarchive document');
    });
  });

  describe('unarchiveMultipleDocuments', () => {
    it('should unarchive multiple documents successfully', async () => {
      const unarchiveSpy = vi.spyOn(archiveService, 'unarchiveDocument');
      unarchiveSpy
        .mockResolvedValueOnce({ success: true, decompressed: false })
        .mockResolvedValueOnce({ success: true, decompressed: true })
        .mockResolvedValueOnce({ success: true, decompressed: false });

      const result = await archiveService.unarchiveMultipleDocuments([1, 2, 3], 1);

      expect(unarchiveSpy).toHaveBeenCalledTimes(3);
      expect(result.success).toBe(3);
      expect(result.failed).toBe(0);
      expect(result.results).toHaveLength(3);
    });

    it('should handle mixed success and failure', async () => {
      const unarchiveSpy = vi.spyOn(archiveService, 'unarchiveDocument');
      unarchiveSpy
        .mockResolvedValueOnce({ success: true, decompressed: false })
        .mockRejectedValueOnce(new Error('Document not found'))
        .mockResolvedValueOnce({ success: true, decompressed: true });

      const result = await archiveService.unarchiveMultipleDocuments([1, 2, 3], 1);

      expect(unarchiveSpy).toHaveBeenCalledTimes(3);
      expect(result.success).toBe(2);
      expect(result.failed).toBe(1);
      expect(result.results).toEqual([
        expect.objectContaining({ documentId: 1, success: true }),
        expect.objectContaining({ documentId: 2, success: false, error: 'Document not found' }),
        expect.objectContaining({ documentId: 3, success: true }),
      ]);
    });
  });

  describe('getArchivedDocuments', () => {
    it('should get archived documents', async () => {
      const mockDocuments = [
        {
          id: 1,
          userId: 1,
          documentName: 'test.docx',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSize: 12,
          createdAt: new Date(),
          archived: true,
          archivedAt: new Date(),
          isCompressed: true,
        },
      ];

      mockDocumentRepository.getArchivedDocuments.mockResolvedValue(mockDocuments);

      const result = await archiveService.getArchivedDocuments(1);

      expect(result).toEqual(mockDocuments);
      expect(mockDocumentRepository.getArchivedDocuments).toHaveBeenCalledWith(1, undefined);
    });

    it('should get archived documents with limit', async () => {
      const mockDocuments = [
        {
          id: 1,
          userId: 1,
          documentName: 'test.docx',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSize: 12,
          createdAt: new Date(),
          archived: true,
          archivedAt: new Date(),
          isCompressed: true,
        },
      ];

      mockDocumentRepository.getArchivedDocuments.mockResolvedValue(mockDocuments);

      const result = await archiveService.getArchivedDocuments(1, 10);

      expect(result).toEqual(mockDocuments);
      expect(mockDocumentRepository.getArchivedDocuments).toHaveBeenCalledWith(1, 10);
    });
  });

  describe('getArchiveStats', () => {
    it('should get archive statistics', async () => {
      const mockStats = {
        totalArchived: 10,
        totalArchivedSize: 1000,
        totalCompressedSize: 300,
        compressionRatio: 70,
      };

      mockDocumentRepository.getArchiveStats.mockResolvedValue(mockStats);

      const result = await archiveService.getArchiveStats(1);

      expect(result).toEqual(mockStats);
    });
  });

  describe('downloadArchivedDocument', () => {
    it('should download and decompress archived document', async () => {
      const originalContent = Buffer.from('test content');
      const compressedContent = await gzipAsync(originalContent);

      mockDocumentRepository.getDocument.mockResolvedValue({
        id: 1,
        userId: 1,
        documentName: 'test.docx',
        fileContent: compressedContent,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: originalContent.length,
        createdAt: new Date(),
        archived: true,
        isCompressed: true,
      });

      mockDocumentRepository.isDocumentCompressed.mockResolvedValue(true);

      const result = await archiveService.downloadArchivedDocument(1, 1);

      expect(result.content.toString()).toBe('test content');
      expect(result.document).toBeDefined();
    });

    it('should download uncompressed archived document', async () => {
      const content = Buffer.from('test content');

      mockDocumentRepository.getDocument.mockResolvedValue({
        id: 1,
        userId: 1,
        documentName: 'test.docx',
        fileContent: content,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: content.length,
        createdAt: new Date(),
        archived: true,
        isCompressed: false,
      });

      mockDocumentRepository.isDocumentCompressed.mockResolvedValue(false);

      const result = await archiveService.downloadArchivedDocument(1, 1);

      expect(result.content.toString()).toBe('test content');
    });
  });

  describe('archiveOldDocuments', () => {
    it('should archive old documents', async () => {
      const mockOldDocuments = [
        { id: 1, userId: 1, documentName: 'old1.docx', fileSize: 100, createdAt: new Date(), mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
        { id: 2, userId: 1, documentName: 'old2.docx', fileSize: 200, createdAt: new Date(), mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
      ];

      mockDocumentRepository.getOldDocuments.mockResolvedValue(mockOldDocuments);
      mockDocumentRepository.getDocument.mockResolvedValue({
        id: 1,
        userId: 1,
        documentName: 'old1.docx',
        fileContent: Buffer.from('old content'),
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 11,
        createdAt: new Date(),
      });
      mockDocumentRepository.archiveDocument.mockResolvedValue(undefined);

      const result = await archiveService.archiveOldDocuments(1, 30);

      expect(result.archivedCount).toBe(2);
      expect(typeof result.totalSizeReduced).toBe('number');
    });

    it('should return zero when no old documents', async () => {
      mockDocumentRepository.getOldDocuments.mockResolvedValue([]);

      const result = await archiveService.archiveOldDocuments(1, 30);

      expect(result.archivedCount).toBe(0);
      expect(result.totalSizeReduced).toBe(0);
    });
  });
});
