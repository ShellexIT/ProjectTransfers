// services/documentService.ts
import { DocumentRepository, Document } from "../repositories/documentRepository";

export class DocumentService {
  constructor(private readonly documentRepository: DocumentRepository) { }

  public async storeGeneratedDocument(
    userId: number,
    documentName: string,
    projectId: number | null,
    parentId: number | null,
    fileBuffer: Buffer,
    mimeType?: string
  ) {
    const fileSize = fileBuffer.length;
    return await this.documentRepository.saveDocument(
      userId,
      documentName,
      projectId,
      parentId,
      fileBuffer,
      fileSize,
      mimeType
    );
  }

  public async getUserDocuments(userId: number, limit?: number) {
    return await this.documentRepository.getUserDocuments(userId, limit);
  }

  public async getDocument(documentId: number, userId: number) {
    return await this.documentRepository.getDocument(documentId, userId);
  }

  public async getDashboardStats(userId: number) {
    return await this.documentRepository.getDashboardStats(userId);
  }

  public async deleteDocument(documentId: number, userId: number) {
    return await this.documentRepository.deleteDocument(documentId, userId);
  }

  /**
   * Delete multiple documents in batch
   * @param documentIds - Array of document IDs to delete
   * @param userId - The user ID who owns the documents
   */
  public async deleteMultipleDocuments(
    documentIds: number[],
    userId: number
  ): Promise<{ success: number; failed: number; results: any[] }> {
    const results = [];
    let successCount = 0;
    let failedCount = 0;

    for (const documentId of documentIds) {
      try {
        const document = await this.documentRepository.deleteDocument(documentId, userId);

        if (document) {
          results.push({
            documentId,
            success: true,
            documentName: document.documentName,
            fileSize: document.fileSize
          });
          successCount++;
        } else {
          results.push({
            documentId,
            success: false,
            error: 'Document not found or no permission'
          });
          failedCount++;
        }
      } catch (error: any) {
        results.push({
          documentId,
          success: false,
          error: error.message
        });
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
 * Move a document to a different project/folder
 */
  public async moveDocument(
    documentId: number,
    userId: number,
    newProjectId: number | null
  ): Promise<Document | null> {
    return await this.documentRepository.moveDocument(
      documentId,
      userId,
      newProjectId
    );
  }

}