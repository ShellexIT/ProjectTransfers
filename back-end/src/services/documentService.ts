// services/documentService.ts
import { DocumentRepository } from "../repositories/documentRepository";

export class DocumentService {
  constructor(private readonly documentRepository: DocumentRepository) { }

  public async storeGeneratedDocument(
    userId: number,
    documentName: string,
    projectId: number | null,
    parentId: number | null,
    fileBuffer: Buffer
  ) {
    const fileSize = fileBuffer.length;
    return await this.documentRepository.saveDocument(
      userId,
      documentName,
      projectId,
      parentId,
      fileBuffer,
      fileSize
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

}