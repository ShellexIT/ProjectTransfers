// repositories/documentRepository.ts
import { Pool } from "pg";

export interface Document {
  id: number;
  userId: number;
  projectId?: number;
  parentId?: number;
  documentName: string;
  fileContent?: Buffer;
  mimeType: string;
  fileSize: number;
  createdAt: Date;
  archived?: boolean;
  archivedAt?: Date;
  isCompressed?: boolean;
  permission?: string; // 'owner' or 'view'
}

export interface TemplateFavorite {
  id: number;
  userId: number;
  templateName: string;
  templatePath: string;
  createdAt: Date;
}

export class DocumentRepository {
  constructor(private readonly pool: Pool) { }

  private readonly baseDocumentSelectQuery = `
    d.id, 
    d.user_id, 
    d.document_name, 
    d.project_id,
    d.parent_id,
    d.mime_type, 
    d.file_size, 
    d.created_at, 
    d.archived, 
    d.archived_at
  `;

  private mapDocumentToRow(row: any): Document {
    return {
      id: row.id,
      userId: row.user_id,
      documentName: row.document_name,
      projectId: row.project_id,
      parentId: row.parent_id,
      mimeType: row.mime_type,
      fileSize: row.file_size,
      fileContent: row.file_content,
      createdAt: row.created_at,
      archived: row.archived,
      archivedAt: row.archived_at,
      isCompressed: row.is_compressed,
      permission: row.permission
    };
  }

  public async saveDocument(
    userId: number,
    documentName: string,
    projectId: number | null,
    parentId: number | null,
    fileContent: Buffer,
    fileSize: number,
    mimeType?: string
  ): Promise<Document> {
    const query = `
      INSERT INTO "document" (user_id, project_id, parent_id, document_name, file_content, file_size, mime_type)
      VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'))
      RETURNING id, user_id, project_id, parent_id, document_name, mime_type, file_size, created_at
    `;

    const result = await this.pool.query(query, [
      userId,
      projectId,
      parentId,
      documentName,
      fileContent,
      fileSize,
      mimeType
    ]);

    return {
      id: result.rows[0].id,
      userId: result.rows[0].user_id,
      projectId: result.rows[0].project_id,
      parentId: result.rows[0].parent_id,
      documentName: result.rows[0].document_name,
      mimeType: result.rows[0].mime_type,
      fileSize: result.rows[0].file_size,
      createdAt: result.rows[0].created_at
    };
  }

  public async getUserDocuments(userId: number, limit?: number): Promise<Document[]> {
    let query = `
      SELECT 
        ${this.baseDocumentSelectQuery},
        CASE 
          WHEN d.user_id = $1 THEN 'owner'
          ELSE ds.permission
        END as permission,
        CASE 
          WHEN d.user_id = $1 THEN d.created_at
          ELSE ds.shared_at
        END as sort_date
      FROM "document" d
      LEFT JOIN "document_share" ds ON d.id = ds.document_id AND ds.shared_with_user_id = $1
      WHERE (d.user_id = $1 OR ds.shared_with_user_id = $1) 
        AND d.archived = FALSE
      ORDER BY sort_date DESC
    `;

    const params = [userId];

    if (limit) {
      query += ` LIMIT $2`;
      params.push(limit);
    }

    const result = await this.pool.query(query, params);
    return result.rows.map(row => (this.mapDocumentToRow(row)));
  }

  public async getDocument(id: number, userId: number): Promise<Document | null> {
    const query = `
      SELECT 
      ${this.baseDocumentSelectQuery},
        d.is_compressed,
        d.file_content, 
        CASE 
          WHEN d.user_id = $2 THEN 'owner'
          ELSE ds.permission
        END as permission
      FROM "document" d
      LEFT JOIN "document_share" ds ON d.id = ds.document_id AND ds.shared_with_user_id = $2
      WHERE d.id = $1 AND (d.user_id = $2 OR ds.shared_with_user_id = $2)
    `;

    const result = await this.pool.query(query, [id, userId]);
    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return this.mapDocumentToRow(row);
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
    const ownerCheck = await this.pool.query(
      'SELECT id, document_name, mime_type, file_size, created_at FROM "document" WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (ownerCheck.rows.length > 0) {
      const query = `
        DELETE 
        FROM "document"
        WHERE id = $1 AND user_id = $2
        RETURNING id, user_id, document_name, mime_type, file_size, created_at
      `;

      const result = await this.pool.query(query, [id, userId]);
      if (result.rows.length === 0) return null;

      const row = result.rows[0];
      return {
        id: row.id,
        userId: row.user_id,
        documentName: row.document_name,
        mimeType: row.mime_type,
        fileSize: row.file_size,
        createdAt: row.created_at
      };
    } else {
      const shareCheck = await this.pool.query(
        `SELECT d.id, d.document_name, d.mime_type, d.file_size, d.created_at
         FROM "document_share" ds
         JOIN "document" d ON ds.document_id = d.id
         WHERE ds.document_id = $1 AND ds.shared_with_user_id = $2`,
        [id, userId]
      );

      if (shareCheck.rows.length > 0) {
        await this.pool.query(
          'DELETE FROM "document_share" WHERE document_id = $1 AND shared_with_user_id = $2',
          [id, userId]
        );
        
        const row = shareCheck.rows[0];
        return {
          id: row.id,
          userId: userId,
          documentName: row.document_name,
          mimeType: row.mime_type,
          fileSize: row.file_size,
          createdAt: row.created_at
        };
      }
    }

    return null;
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
      SELECT 
        ${this.baseDocumentSelectQuery},
        d.is_compressed
      FROM "document" d
      WHERE user_id = $1 AND archived = TRUE
      ORDER BY archived_at DESC
    `;
    const params = [userId];

    if (limit) {
      query += ` LIMIT $2`;
      params.push(limit);
    }

    const result = await this.pool.query(query, params);
    return result.rows.map(row => (this.mapDocumentToRow(row)));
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

  public async countUserDocuments(userId: number): Promise<number> {
    const query = `
      SELECT COUNT(*) as count
      FROM "document"
      WHERE user_id = $1 AND archived = FALSE
    `;
    const result = await this.pool.query(query, [userId]);
    return Number.parseInt(result.rows[0].count, 10);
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
    return result.rows.map(row => (this.mapDocumentToRow(row)));
  }
  // Document sharing methods

  // Share a document with another user (owner only)
  public async shareDocument(
    documentId: number,
    ownerUserId: number,
    sharedWithUserId: number
  ): Promise<void> {
    // Verify owner actually owns the document
    const ownerCheck = `SELECT id FROM "document" WHERE id = $1 AND user_id = $2`;
    const ownerResult = await this.pool.query(ownerCheck, [documentId, ownerUserId]);

    if (ownerResult.rows.length === 0) {
      throw new Error('Document not found or user is not the owner');
    }

    // Insert share record (UNIQUE constraint prevents duplicates)
    const query = `
      INSERT INTO "document_share" (document_id, owner_user_id, shared_with_user_id, permission)
      VALUES ($1, $2, $3, 'view')
      ON CONFLICT (document_id, shared_with_user_id) DO NOTHING
    `;
    await this.pool.query(query, [documentId, ownerUserId, sharedWithUserId]);
  }

  // Get documents shared WITH this user
  public async getSharedDocuments(userId: number, limit?: number): Promise<Document[]> {
    let query = `
      SELECT ${this.baseDocumentSelectQuery}
      FROM "document" d
      INNER JOIN "document_share" ds ON d.id = ds.document_id
      WHERE ds.shared_with_user_id = $1 AND d.archived = FALSE
      ORDER BY ds.shared_at DESC
    `;

    const params = [userId];

    if (limit) {
      query += ` LIMIT $2`;
      params.push(limit);
    }

    const result = await this.pool.query(query, params);
    return result.rows.map(row => (this.mapDocumentToRow(row)));
  }

  // Check if user has access to document (owner or shared)
  public async isUserAuthorizedForDocument(documentId: number, userId: number): Promise<boolean> {
    const query = `
      SELECT 1 FROM "document"
      WHERE id = $1 
        AND (user_id = $2 OR id IN (
          SELECT document_id FROM "document_share" WHERE shared_with_user_id = $2
        ))
      LIMIT 1
    `;
    const result = await this.pool.query(query, [documentId, userId]);
    return result.rows.length > 0;
  }

  // Revoke share access
  public async revokeShare(documentId: number, sharedWithUserId: number): Promise<void> {
    const query = `DELETE FROM "document_share" WHERE document_id = $1 AND shared_with_user_id = $2`;
    await this.pool.query(query, [documentId, sharedWithUserId]);
  }

  // Get unseen shared documents for a user (shares where seen_at IS NULL)
  public async getUnseenSharedDocuments(userId: number): Promise<Array<{ id: number; documentName: string; ownerUsername: string; sharedAt: Date }>> {
    const query = `
      SELECT ds.id, d.document_name, u.username AS owner_username, ds.shared_at
      FROM "document_share" ds
      JOIN "document" d ON d.id = ds.document_id
      JOIN "user" u ON u.id = ds.owner_user_id
      WHERE ds.shared_with_user_id = $1
        AND ds.seen_at IS NULL
        AND d.archived = FALSE
      ORDER BY ds.shared_at DESC
    `;
    const result = await this.pool.query(query, [userId]);
    return result.rows.map(row => ({
      id: row.id,
      documentName: row.document_name,
      ownerUsername: row.owner_username,
      sharedAt: row.shared_at,
    }));
  }

  // Mark all unseen shares as seen for a user
  public async markSharedDocumentsAsSeen(userId: number): Promise<void> {
    const query = `
      UPDATE "document_share" SET seen_at = NOW()
      WHERE shared_with_user_id = $1 AND seen_at IS NULL
    `;
    await this.pool.query(query, [userId]);
  }

  /**
   * Add a template to user's favorites
   */
  public async addTemplateFavorite(
    userId: number,
    templateName: string,
    templatePath: string
  ): Promise<TemplateFavorite> {
    const query = `
      INSERT INTO "template_favorite" (user_id, template_name, template_path, created_at)
      VALUES ($1, $2, $3, NOW())
      RETURNING id, user_id, template_name, template_path, created_at
    `;

    try {
      const result = await this.pool.query(query, [userId, templateName, templatePath]);

      if (result.rowCount === 0) {
        throw new Error("Failed to add favorite");
      }

      return this.mapRowToTemplateFavorite(result.rows[0]);
    } catch (error: any) {
      if (error.code === "23505") {
        throw new Error("Template already in favorites");
      }
      throw error;
    }
  }

  /**
   * Remove a template from user's favorites
   */
  public async removeTemplateFavorite(
    userId: number,
    templateName: string,
    templatePath: string
  ): Promise<boolean> {
    const query = `
      DELETE FROM "template_favorite"
      WHERE user_id = $1 AND template_name = $2 AND template_path = $3
    `;

    const result = await this.pool.query(query, [userId, templateName, templatePath]);
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Get all favorite templates for a user
   */
  public async getUserTemplateFavorites(userId: number): Promise<TemplateFavorite[]> {
    const query = `
      SELECT id, user_id, template_name, template_path, created_at
      FROM "template_favorite"
      WHERE user_id = $1
      ORDER BY created_at DESC
    `;

    const result = await this.pool.query(query, [userId]);
    return result.rows.map(this.mapRowToTemplateFavorite);
  }

  /**
   * Check if a template is favorited by a user
   */
  public async isTemplateFavorite(
    userId: number,
    templateName: string,
    templatePath: string
  ): Promise<boolean> {
    const query = `
      SELECT EXISTS(
        SELECT 1 FROM "template_favorite"
        WHERE user_id = $1 AND template_name = $2 AND template_path = $3
      ) as is_favorite
    `;

    const result = await this.pool.query(query, [userId, templateName, templatePath]);
    return result.rows[0].is_favorite;
  }

  /**
   * Get favorite status for multiple templates (batch check)
   */
  public async getTemplateFavoriteStatus(
    userId: number,
    templates: Array<{ name: string; path: string }>
  ): Promise<Record<string, boolean>> {
    if (templates.length === 0) {
      return {};
    }

    // Use path directly - it already includes the filename
    const templatePaths = templates.map(t => t.path);

    const query = `
      SELECT template_path
      FROM "template_favorite"
      WHERE user_id = $1
      AND template_path = ANY($2::text[])
    `;

    const result = await this.pool.query(query, [userId, templatePaths]);

    const favoriteMap: Record<string, boolean> = {};

    // Initialize all as false using path as key
    templates.forEach(t => {
      favoriteMap[t.path] = false;
    });

    // Set favorited ones to true
    result.rows.forEach(row => {
      favoriteMap[row.template_path] = true;
    });

    return favoriteMap;
  }

  /**
   * Get count of favorites for a user
   */
  public async getTemplateFavoriteCount(userId: number): Promise<number> {
    const query = `
      SELECT COUNT(*) as count
      FROM "template_favorite"
      WHERE user_id = $1
    `;

    const result = await this.pool.query(query, [userId]);
    return parseInt(result.rows[0].count, 10);
  }

  // change documents folder
  public async moveDocument(
    documentId: number,
    userId: number,
    newProjectId: number | null
  ): Promise<Document | null> {
    // Verify ownership
    const ownerCheck = await this.pool.query(
      'SELECT id FROM "document" WHERE id = $1 AND user_id = $2',
      [documentId, userId]
    );

    if (ownerCheck.rows.length === 0) {
      return null;
    }

    const query = `
    UPDATE "document"
    SET project_id = $1
    WHERE id = $2 AND user_id = $3
    RETURNING id, user_id, project_id, document_name, mime_type, file_size, created_at
  `;

    const result = await this.pool.query(query, [
      newProjectId,
      documentId,
      userId
    ]);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      userId: row.user_id,
      projectId: row.project_id,
      documentName: row.document_name,
      mimeType: row.mime_type,
      fileSize: row.file_size,
      createdAt: row.created_at
      // Remove updatedAt
    };
  }

  /**
   * Map database row to TemplateFavorite object
   */
  private mapRowToTemplateFavorite(row: any): TemplateFavorite {
    return {
      id: row.id,
      userId: row.user_id,
      templateName: row.template_name,
      templatePath: row.template_path,
      createdAt: row.created_at,
    };
  }
}