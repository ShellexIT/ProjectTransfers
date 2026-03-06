// services/archiveService.ts
import { gzip, gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { DocumentRepository } from '../repositories/documentRepository';
import logger from '../config/logger.config';

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

const DEFAULT_ARCHIVE_OPTIONS: ArchiveOptions = {
  compress: true,
  compressionLevel: 6
};

export interface ArchiveOptions {
  compress?: boolean;
  compressionLevel?: number; // 0-9, where 9 is maximum compression
}

export interface ArchiveStats {
  totalArchived: number;
  totalArchivedSize: number;
  totalCompressedSize: number;
  compressionRatio: number;
}

export class ArchiveService {
  constructor(private readonly documentRepository: DocumentRepository) {}

  /**
   * Archive a document with optional compression
   * @param documentId - The ID of the document to archive
   * @param userId - The user ID who owns the document
   * @param options - Archive options including compression settings
   */
  public async archiveDocument(
    documentId: number,
    userId: number,
    options: ArchiveOptions = DEFAULT_ARCHIVE_OPTIONS
  ): Promise<{ success: boolean; originalSize: number; compressedSize?: number; compressionRatio?: number }> {
    try {
      // Get the document
      const document = await this.documentRepository.getDocument(documentId, userId);
      
      if (!document) {
        throw new Error('Document not found');
      }

      if (!document.fileContent) {
        throw new Error('Document has no content');
      }

      let fileContent = document.fileContent;
      let isCompressed = false;
      const originalSize = document.fileSize;
      let compressedSize = originalSize;

      // Compress if requested
      if (options.compress) {
        logger.info(`Compressing document ${documentId} for user ${userId}...`);
        
        const compressedBuffer = await gzipAsync(document.fileContent, {
          level: options.compressionLevel || 6
        });
        
        fileContent = compressedBuffer;
        isCompressed = true;
        compressedSize = compressedBuffer.length;
        
        const ratio = ((1 - (compressedSize / originalSize)) * 100).toFixed(2);
        logger.info(`Compression completed: ${originalSize} bytes -> ${compressedSize} bytes (${ratio}% reduction)`);
      }

      // Update document with archived status and potentially compressed content
      await this.documentRepository.archiveDocument(documentId, userId, fileContent, isCompressed, options.compress ? compressedSize : undefined);

      return {
        success: true,
        originalSize,
        compressedSize: options.compress ? compressedSize : undefined,
        compressionRatio: options.compress ? Number.parseFloat(((1 - (compressedSize / originalSize)) * 100).toFixed(2)) : undefined
      };
    } catch (error: any) {
      logger.error(`Error archiving document ${documentId}:`, error);
      throw new Error(`Failed to archive document: ${error.message}`);
    }
  }

  /**
   * Archive multiple documents in batch
   * @param documentIds - Array of document IDs to archive
   * @param userId - The user ID who owns the documents
   * @param options - Archive options including compression settings
   */
  public async archiveMultipleDocuments(
    documentIds: number[],
    userId: number,
    options: ArchiveOptions = DEFAULT_ARCHIVE_OPTIONS
  ): Promise<{ success: number; failed: number; results: any[] }> {
    const results = [];
    let successCount = 0;
    let failedCount = 0;

    for (const documentId of documentIds) {
      try {
        const result = await this.archiveDocument(documentId, userId, options);
        results.push({ documentId, ...result });
        successCount++;
      } catch (error: any) {
        results.push({ documentId, success: false, error: error.message });
        failedCount++;
      }
    }

    return {
      success: successCount,
      failed: failedCount,
      results
    };
  }

  /**
   * Unarchive a document and decompress if needed
   * @param documentId - The ID of the document to unarchive
   * @param userId - The user ID who owns the document
   */
  public async unarchiveDocument(
    documentId: number,
    userId: number
  ): Promise<{ success: boolean; decompressed: boolean }> {
    try {
      const document = await this.documentRepository.getDocument(documentId, userId);
      
      if (!document) {
        throw new Error('Document not found');
      }

      if (!document.fileContent) {
        throw new Error('Document has no content');
      }

      let fileContent = document.fileContent;
      let wasCompressed = false;

      // Check if document is compressed and decompress
      const isCompressed = await this.documentRepository.isDocumentCompressed(documentId, userId);
      
      if (isCompressed) {
        logger.info(`Decompressing document ${documentId} for user ${userId}...`);
        
        try {
          const decompressedBuffer = await gunzipAsync(document.fileContent);
          fileContent = decompressedBuffer;
          wasCompressed = true;
          
          logger.info(`Decompression completed: ${document.fileContent.length} bytes -> ${decompressedBuffer.length} bytes`);
        } catch (decompressError) {
          logger.error(`Error decompressing document ${documentId}:`, decompressError);
          throw new Error('Failed to decompress document. File may be corrupted.');
        }
      }

      // Update document with unarchived status and decompressed content
      await this.documentRepository.unarchiveDocument(documentId, userId, fileContent);

      return {
        success: true,
        decompressed: wasCompressed
      };
    } catch (error: any) {
      logger.error(`Error unarchiving document ${documentId}:`, error);
      throw new Error(`Failed to unarchive document: ${error.message}`);
    }
  }

  /**
   * Get list of archived documents for a user
   * @param userId - The user ID
   * @param limit - Maximum number of documents to retrieve
   */
  public async getArchivedDocuments(userId: number, limit?: number) {
    return await this.documentRepository.getArchivedDocuments(userId, limit);
  }

  /**
   * Unarchive multiple documents in batch
   * @param documentIds - Array of document IDs to unarchive
   * @param userId - The user ID who owns the documents
   */
  public async unarchiveMultipleDocuments(
    documentIds: number[],
    userId: number
  ): Promise<{ success: number; failed: number; results: any[] }> {
    const results = [];
    let successCount = 0;
    let failedCount = 0;

    for (const documentId of documentIds) {
      try {
        const result = await this.unarchiveDocument(documentId, userId);
        results.push({ documentId, ...result });
        successCount++;
      } catch (error: any) {
        results.push({ documentId, success: false, error: error.message });
        failedCount++;
      }
    }

    return {
      success: successCount,
      failed: failedCount,
      results
    };
  }


  /**
   * Get archive statistics for a user
   * @param userId - The user ID
   */
  public async getArchiveStats(userId: number): Promise<ArchiveStats> {
    return await this.documentRepository.getArchiveStats(userId);
  }

  /**
   * Download archived document (with automatic decompression)
   * @param documentId - The ID of the document to download
   * @param userId - The user ID who owns the document
   */
  public async downloadArchivedDocument(
    documentId: number,
    userId: number
  ): Promise<{ content: Buffer; document: any }> {
    const document = await this.documentRepository.getDocument(documentId, userId);
    
    if (!document) {
      throw new Error('Document not found');
    }

    if (!document.fileContent) {
      throw new Error('Document has no content');
    }

    // Check if compressed and decompress if needed
    const isCompressed = await this.documentRepository.isDocumentCompressed(documentId, userId);
    
    let content = document.fileContent;
    if (isCompressed) {
      logger.info(`Decompressing archived document ${documentId} for download...`);
      content = await gunzipAsync(document.fileContent);
    }

    return { content, document };
  }

  /**
   * Bulk archive old documents based on age
   * @param userId - The user ID
   * @param olderThanDays - Archive documents older than this many days
   * @param options - Archive options
   */
  public async archiveOldDocuments(
    userId: number,
    olderThanDays: number,
    options: ArchiveOptions = DEFAULT_ARCHIVE_OPTIONS
  ): Promise<{ archivedCount: number; totalSizeReduced: number }> {
    const oldDocuments = await this.documentRepository.getOldDocuments(userId, olderThanDays);
    
    if (oldDocuments.length === 0) {
      return { archivedCount: 0, totalSizeReduced: 0 };
    }

    const documentIds = oldDocuments.map(doc => doc.id);
    const result = await this.archiveMultipleDocuments(documentIds, userId, options);
    
    const totalSizeReduced = result.results
      .filter(r => r.success && r.compressedSize)
      .reduce((acc, r) => acc + (r.originalSize - r.compressedSize!), 0);

    return {
      archivedCount: result.success,
      totalSizeReduced
    };
  }
}
