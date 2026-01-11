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
      SELECT id, user_id, document_name, mime_type, file_size, created_at
      FROM "document"
      WHERE user_id = $1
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
      createdAt: row.created_at
    }));
  }

  public async getDocument(id: number, userId: number): Promise<Document | null> {
    const query = `
      SELECT id, user_id, document_name, file_content, mime_type, file_size, created_at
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
      createdAt: row.created_at
    };
  }

  public async getDashboardStats(userId: number): Promise<{ totalDocuments: number; completedToday: number }> {
    const query = `
      SELECT 
        COUNT(*) as total_count,
        COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE) as today_count
      FROM "document"
      WHERE user_id = $1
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
}