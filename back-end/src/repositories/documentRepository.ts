// repositories/documentRepository.ts
import { Pool } from "pg";

export interface Document {
  id: number;
  userId: number;
  documentName: string;
  fileContent?: Buffer;
  mimeType: string;
  fileSize: number;
  createdAt: Date;
  archived?: boolean;
  archivedAt?: Date;
  isCompressed?: boolean;
}

export class DocumentRepository {
  constructor(private readonly pool: Pool) { }

  public async saveDocument(
    userId: number,
    documentName: string,
    fileContent: Buffer,
    fileSize: number
  ): Promise<Document> {
    const query = `
      INSERT INTO "document" (user_id, document_name, file_content, file_size)
      VALUES ($1, $2, $3, $4)
      RETURNING id, user_id, document_name, mime_type, file_size, created_at
    `;

    const result = await this.pool.query(query, [
      userId,
      documentName,
      fileContent,
      fileSize
    ]);

    return {
      id: result.rows[0].id,
      userId: result.rows[0].user_id,
      documentName: result.rows[0].document_name,
      mimeType: result.rows[0].mime_type,
      fileSize: result.rows[0].file_size,
      createdAt: result.rows[0].created_at
    };
  }

  public async getUserDocuments(userId: number, limit?: number): Promise<Document[]> {
    let query = `
      SELECT id, user_id, document_name, mime_type, file_size, created_at, archived, archived_at
      FROM "document"
      WHERE user_id = $1 AND archived = FALSE
      ORDER BY created_at DESC
    `;

    const params = [userId];

    if (limit) {
      query += ` LIMIT $2`;
      params.push(limit);
    }

    const result = await this.pool.query(query, params);
    return result.rows.map(row => ({
      id: row.id,
      userId: row.user_id,
      documentName: row.document_name,
      mimeType: row.mime_type,
      fileSize: row.file_size,
      createdAt: row.created_at,
      archived: row.archived,
      archivedAt: row.archived_at
    }));
  }

  public async getDocument(id: number, userId: number): Promise<Document | null> {
    const query = `
      SELECT id, user_id, document_name, file_content, mime_type, file_size, created_at, archived, archived_at, is_compressed
      FROM "document"
      WHERE id = $1 AND user_id = $2
    `;

    const result = await this.pool.query(query, [id, userId]);
    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.id,
      userId: row.user_id,
      documentName: row.document_name,
      fileContent: row.file_content,
      mimeType: row.mime_type,
      fileSize: row.file_size,
      createdAt: row.created_at,
      archived: row.archived,
      archivedAt: row.archived_at,
      isCompressed: row.is_compressed
    };
  }

  public async getDashboardStats(userId: number): Promise<{ totalDocuments: number; completedToday: number }> {
    const query = `
      SELECT 
        COUNT(*) as total_count,
        COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE) as today_count
      FROM "document"
      WHERE user_id = $1 AND archived = FALSE
    `;
    const result = await this.pool.query(query, [userId]);
    return {
      totalDocuments: Number.parseInt(result.rows[0].total_count, 10),
      completedToday: Number.parseInt(result.rows[0].today_count, 10)
    };
  }

  public async deleteDocument(id: number, userId: number): Promise<Document | null> {
    const query = `
      DELETE 
      FROM "document"
      WHERE id = $1 AND user_id = $2
      RETURNING id, user_id, document_name, mime_type, file_size, created_at
    `;

    const result = await this.pool.query(query, [id, userId]);
    if(result.rows.length === 0) return null;
    
    const row = result.rows[0];
    return {
       id: row.id,
      userId: row.user_id,
      documentName: row.document_name,
      mimeType: row.mime_type,
      fileSize: row.file_size,
      createdAt: row.created_at
    }
  }

  // Archive-related methods

  public async archiveDocument(
    documentId: number,
    userId: number,
    fileContent: Buffer,
    isCompressed: boolean,
    compressedSize?: number
  ): Promise<void> {
    const query = `
      UPDATE "document"
      SET archived = TRUE,
          archived_at = CURRENT_TIMESTAMP,
          is_compressed = $3,
          file_content = $4,
          file_size = COALESCE($5, file_size)
      WHERE id = $1 AND user_id = $2
    `;
    await this.pool.query(query, [documentId, userId, isCompressed, fileContent, compressedSize]);
  }

  public async unarchiveDocument(
    documentId: number,
    userId: number,
    fileContent: Buffer
  ): Promise<void> {
    const query = `
      UPDATE "document"
      SET archived = FALSE,
          archived_at = NULL,
          is_compressed = FALSE,
          file_content = $3
      WHERE id = $1 AND user_id = $2
    `;
    await this.pool.query(query, [documentId, userId, fileContent]);
  }

  public async isDocumentCompressed(documentId: number, userId: number): Promise<boolean> {
    const query = `
      SELECT is_compressed
      FROM "document"
      WHERE id = $1 AND user_id = $2
    `;
    const result = await this.pool.query(query, [documentId, userId]);
    return result.rows.length > 0 ? result.rows[0].is_compressed : false;
  }

  public async getArchivedDocuments(userId: number, limit?: number): Promise<Document[]> {
    let query = `
      SELECT id, user_id, document_name, mime_type, file_size, created_at, archived, archived_at, is_compressed
      FROM "document"
      WHERE user_id = $1 AND archived = TRUE
      ORDER BY archived_at DESC
    `;

    const params = [userId];

    if (limit) {
      query += ` LIMIT $2`;
      params.push(limit);
    }

    const result = await this.pool.query(query, params);
    return result.rows.map(row => ({
      id: row.id,
      userId: row.user_id,
      documentName: row.document_name,
      mimeType: row.mime_type,
      fileSize: row.file_size,
      createdAt: row.created_at,
      archived: row.archived,
      archivedAt: row.archived_at,
      isCompressed: row.is_compressed
    }));
  }

  public async getArchiveStats(userId: number): Promise<{
    totalArchived: number;
    totalArchivedSize: number;
    totalCompressedSize: number;
    compressionRatio: number;
  }> {
    const query = `
      SELECT 
        COUNT(*) as total_archived,
        SUM(file_size) as total_archived_size,
        SUM(CASE WHEN is_compressed THEN LENGTH(file_content) ELSE file_size END) as total_compressed_size
      FROM "document"
      WHERE user_id = $1 AND archived = TRUE
    `;
    const result = await this.pool.query(query, [userId]);
    const row = result.rows[0];
    
    const totalArchived = Number.parseInt(row.total_archived, 10) || 0;
    const totalArchivedSize = Number.parseInt(row.total_archived_size, 10) || 0;
    const totalCompressedSize = Number.parseInt(row.total_compressed_size, 10) || 0;
    const compressionRatio = totalArchivedSize > 0 
      ? Number.parseFloat(((1 - (totalCompressedSize / totalArchivedSize)) * 100).toFixed(2))
      : 0;

    return {
      totalArchived,
      totalArchivedSize,
      totalCompressedSize,
      compressionRatio
    };
  }

  public async getOldDocuments(userId: number, olderThanDays: number): Promise<Document[]> {
    const query = `
      SELECT id, user_id, document_name, mime_type, file_size, created_at
      FROM "document"
      WHERE user_id = $1 
        AND archived = FALSE
        AND created_at < NOW() - INTERVAL '${olderThanDays} days'
      ORDER BY created_at ASC
    `;
    const result = await this.pool.query(query, [userId]);
    return result.rows.map(row => ({
      id: row.id,
      userId: row.user_id,
      documentName: row.document_name,
      mimeType: row.mime_type,
      fileSize: row.file_size,
      createdAt: row.created_at
    }));
  }
}