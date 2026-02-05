import { Pool } from "pg";

export interface ProjectFolder {
  id: number;
  userId: number;
  name: string;
  description: string | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
  documentCount: number;
}

export class ProjectFolderRepository {
  constructor(private readonly pool: Pool) { }

  private mapRow(row: any): ProjectFolder {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      description: row.description ?? null,
      isDefault: row.is_default,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      documentCount: Number.parseInt(row.document_count ?? 0, 10) || 0
    };
  }

  public async ensureDefaultProject(userId: number): Promise<ProjectFolder> {
    const upsert = `
      INSERT INTO "project_folder" (user_id, name, description, is_default)
      VALUES ($1, 'General', 'Default project for documents', TRUE)
      ON CONFLICT (user_id, name)
      DO UPDATE SET is_default = TRUE, updated_at = CURRENT_TIMESTAMP
      RETURNING id, user_id, name, description, is_default, created_at, updated_at, 0::int AS document_count
    `;

    const result = await this.pool.query(upsert, [userId]);
    return this.mapRow(result.rows[0]);
  }

  public async getProjects(userId: number): Promise<ProjectFolder[]> {
    const query = `
      SELECT 
        p.id,
        p.user_id,
        p.name,
        p.description,
        p.is_default,
        p.created_at,
        p.updated_at,
        COUNT(d.id) AS document_count
      FROM "project_folder" p
      LEFT JOIN "document" d ON d.project_id = p.id
      WHERE p.user_id = $1
      GROUP BY p.id
      ORDER BY p.is_default DESC, p.created_at ASC
    `;

    const result = await this.pool.query(query, [userId]);
    return result.rows.map((row: any) => this.mapRow(row));
  }

  public async createProject(
    userId: number,
    name: string,
    description?: string | null
  ): Promise<ProjectFolder> {
    const query = `
      INSERT INTO "project_folder" (user_id, name, description, is_default)
      VALUES ($1, $2, $3, FALSE)
      RETURNING id, user_id, name, description, is_default, created_at, updated_at, 0::int AS document_count
    `;
    const result = await this.pool.query(query, [userId, name, description ?? null]);
    return this.mapRow(result.rows[0]);
  }

  public async updateProject(
    userId: number,
    projectId: number,
    updates: { name?: string; description?: string | null }
  ): Promise<ProjectFolder | null> {
    const query = `
      UPDATE "project_folder"
      SET
        name = COALESCE($3, name),
        description = COALESCE($4, description),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND user_id = $2
      RETURNING id, user_id, name, description, is_default, created_at, updated_at, 0::int AS document_count
    `;
    const result = await this.pool.query(query, [
      projectId,
      userId,
      updates.name ?? null,
      updates.description ?? null
    ]);
    if (result.rows.length === 0) return null;
    return this.mapRow(result.rows[0]);
  }

  public async deleteProject(userId: number, projectId: number): Promise<boolean> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      const check = await client.query(
        `SELECT is_default FROM "project_folder" WHERE id = $1 AND user_id = $2`,
        [projectId, userId]
      );

      if (check.rows.length === 0) {
        await client.query('ROLLBACK');
        return false;
      }

      if (check.rows[0].is_default) {
        await client.query('ROLLBACK');
        throw new Error("Cannot delete the default project");
      }

      // Delete all documents in this project first
      await client.query(
        `DELETE FROM "document" WHERE project_id = $1 AND user_id = $2`,
        [projectId, userId]
      );

      const result = await client.query(
        `DELETE FROM "project_folder" WHERE id = $1 AND user_id = $2`,
        [projectId, userId]
      );

      await client.query('COMMIT');
      return (result.rowCount ?? 0) > 0;

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}