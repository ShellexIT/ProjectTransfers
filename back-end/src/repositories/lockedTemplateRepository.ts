import { Pool } from "pg";

export type LockedPlaceholder = {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "dropdown";
  required: boolean;
  options: string[];
  value?: string;
  sourceText?: string;
};

export interface LockedTemplate {
  id: number;
  userId: number;
  name: string;
  originalFilename: string;
  placeholders: LockedPlaceholder[];
  templateBlob: Buffer;
  createdAt: Date;
  updatedAt: Date;
}

export class LockedTemplateRepository {
  constructor(private readonly pool: Pool) {}

  private mapRow(row: any): LockedTemplate {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      originalFilename: row.original_filename,
      placeholders: row.placeholders || [],
      templateBlob: row.template_blob,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public async create(userId: number, name: string, originalFilename: string, templateBlob: Buffer, placeholders: LockedPlaceholder[]): Promise<LockedTemplate> {
    const query = `
      INSERT INTO "locked_template" (user_id, name, original_filename, template_blob, placeholders)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    const values = [userId, name.trim(), originalFilename, templateBlob, JSON.stringify(placeholders)];
    const result = await this.pool.query(query, values);
    return this.mapRow(result.rows[0]);
  }

  public async findById(userId: number, id: number): Promise<LockedTemplate | null> {
    const query = `SELECT * FROM "locked_template" WHERE id = $1 AND user_id = $2`;
    const result = await this.pool.query(query, [id, userId]);
    if (result.rows.length === 0) return null;
    return this.mapRow(result.rows[0]);
  }

  public async findAllByUser(userId: number): Promise<Array<Omit<LockedTemplate, "templateBlob">>> {
    const query = `
      SELECT id, user_id, name, original_filename, placeholders, created_at, updated_at
      FROM "locked_template"
      WHERE user_id = $1
      ORDER BY updated_at DESC
    `;

    const result = await this.pool.query(query, [userId]);
    return result.rows.map((row: any) => ({
      id: row.id,
      userId: row.user_id,
      name: row.name,
      originalFilename: row.original_filename,
      placeholders: row.placeholders || [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  public async updatePlaceholders(userId: number, id: number, placeholders: LockedPlaceholder[]): Promise<LockedTemplate | null> {
    const query = `
      UPDATE "locked_template"
      SET placeholders = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2 AND user_id = $3
      RETURNING *
    `;

    const result = await this.pool.query(query, [JSON.stringify(placeholders), id, userId]);
    if (result.rows.length === 0) return null;
    return this.mapRow(result.rows[0]);
  }

  public async delete(userId: number, id: number): Promise<boolean> {
    const query = `DELETE FROM "locked_template" WHERE id = $1 AND user_id = $2`;
    const result = await this.pool.query(query, [id, userId]);
    return (result.rowCount || 0) > 0;
  }
}
