// repositories/templateRepository.ts
import { Pool } from "pg";
import type { PlaceholderField } from "../dto/templateDTO";

export interface Template {
  id: number;
  userId: number;
  name: string;
  description?: string;
  category: string;
  contentJson: object;
  placeholders: PlaceholderField[];
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class TemplateRepository {
  constructor(private readonly pool: Pool) {}

  private mapRowToTemplate(row: any): Template {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      description: row.description || undefined,
      category: row.category || "general",
      contentJson: row.content_json,
      placeholders: row.placeholders || [],
      isPublished: row.is_published,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public async create(
    userId: number,
    name: string,
    description: string | null,
    category: string,
    contentJson: object,
    placeholders: PlaceholderField[],
    isPublished: boolean
  ): Promise<Template> {
    const query = `
      INSERT INTO "template" (user_id, name, description, category, content_json, placeholders, is_published)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const values = [
      userId,
      name.trim(),
      description || null,
      category || "general",
      JSON.stringify(contentJson),
      JSON.stringify(placeholders),
      isPublished,
    ];

    try {
      const result = await this.pool.query(query, values);
      return this.mapRowToTemplate(result.rows[0]);
    } catch (error: any) {
      if (error.code === "23505") {
        throw new Error("A template with this name already exists");
      }
      throw error;
    }
  }

  public async findById(id: number, userId: number): Promise<Template | null> {
    const query = `SELECT * FROM "template" WHERE id = $1 AND user_id = $2`;
    const result = await this.pool.query(query, [id, userId]);
    if (result.rows.length === 0) return null;
    return this.mapRowToTemplate(result.rows[0]);
  }

  public async findAllByUser(userId: number): Promise<Template[]> {
    const query = `
      SELECT * FROM "template"
      WHERE user_id = $1
      ORDER BY updated_at DESC
    `;
    const result = await this.pool.query(query, [userId]);
    return result.rows.map((row) => this.mapRowToTemplate(row));
  }

  public async findPublishedByUser(userId: number): Promise<Template[]> {
    const query = `
      SELECT * FROM "template"
      WHERE user_id = $1 AND is_published = TRUE
      ORDER BY updated_at DESC
    `;
    const result = await this.pool.query(query, [userId]);
    return result.rows.map((row) => this.mapRowToTemplate(row));
  }

 
  public async findPublishedByName(userId: number, name: string): Promise<Template | null> {
    // Try exact match first
    const exactQuery = `
      SELECT * FROM "template"
      WHERE user_id = $1 AND name = $2 AND is_published = TRUE
      LIMIT 1
    `;
    const exactResult = await this.pool.query(exactQuery, [userId, name]);
    if (exactResult.rows.length > 0) {
      return this.mapRowToTemplate(exactResult.rows[0]);
    }

    // If no exact match, try case-insensitive match
    const ciQuery = `
      SELECT * FROM "template"
      WHERE user_id = $1 AND LOWER(name) = LOWER($2) AND is_published = TRUE
      LIMIT 1
    `;
    const ciResult = await this.pool.query(ciQuery, [userId, name]);
    if (ciResult.rows.length > 0) {
      return this.mapRowToTemplate(ciResult.rows[0]);
    }

    return null;
  }

  public async update(
    id: number,
    userId: number,
    data: {
      name?: string;
      description?: string;
      category?: string;
      contentJson?: object;
      placeholders?: PlaceholderField[];
      isPublished?: boolean;
    }
  ): Promise<Template | null> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(data.name.trim());
    }
    if (data.description !== undefined) {
      updates.push(`description = $${paramCount++}`);
      values.push(data.description);
    }
    if (data.category !== undefined) {
      updates.push(`category = $${paramCount++}`);
      values.push(data.category);
    }
    if (data.contentJson !== undefined) {
      updates.push(`content_json = $${paramCount++}`);
      values.push(JSON.stringify(data.contentJson));
    }
    if (data.placeholders !== undefined) {
      updates.push(`placeholders = $${paramCount++}`);
      values.push(JSON.stringify(data.placeholders));
    }
    if (data.isPublished !== undefined) {
      updates.push(`is_published = $${paramCount++}`);
      values.push(data.isPublished);
    }

    if (updates.length === 0) {
      return this.findById(id, userId);
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);
    values.push(userId);

    const query = `
      UPDATE "template"
      SET ${updates.join(", ")}
      WHERE id = $${paramCount++} AND user_id = $${paramCount}
      RETURNING *
    `;

    try {
      const result = await this.pool.query(query, values);
      if (result.rows.length === 0) return null;
      return this.mapRowToTemplate(result.rows[0]);
    } catch (error: any) {
      if (error.code === "23505") {
        throw new Error("A template with this name already exists");
      }
      throw error;
    }
  }

  public async delete(id: number, userId: number): Promise<Template | null> {
    const query = `
      DELETE FROM "template"
      WHERE id = $1 AND user_id = $2
      RETURNING *
    `;
    const result = await this.pool.query(query, [id, userId]);
    if (result.rows.length === 0) return null;
    return this.mapRowToTemplate(result.rows[0]);
  }

  public async duplicate(id: number, userId: number, newName: string): Promise<Template> {
    const original = await this.findById(id, userId);
    if (!original) {
      throw new Error("Template not found");
    }

    return this.create(
      userId,
      newName,
      original.description || null,
      original.category,
      original.contentJson,
      original.placeholders,
      false
    );
  }

  public async getStats(userId: number): Promise<{
    total: number;
    published: number;
    draft: number;
  }> {
    const query = `
      SELECT
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE is_published = TRUE) as published,
        COUNT(*) FILTER (WHERE is_published = FALSE) as draft
      FROM "template"
      WHERE user_id = $1
    `;
    const result = await this.pool.query(query, [userId]);
    const row = result.rows[0];
    return {
      total: parseInt(row.total, 10),
      published: parseInt(row.published, 10),
      draft: parseInt(row.draft, 10),
    };
  }
}