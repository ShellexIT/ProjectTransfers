
import { Pool } from "pg";

export interface Draft {
    id: number;
    userId: number;
    formData: any;
    lastModified: Date;
    templateType: string;
}

export class DraftRepository {
    constructor(private readonly pool: Pool) { }

    private mapDraftToRow(row: any): Draft {
        return {
            id: row.id,
            userId: row.user_id,
            formData: row.form_data,
            lastModified: row.last_modified,
            templateType: row.template_type
        };
    }

    public async saveDraft(
        userId: number,
        formData: any,
        templateType: string
    ): Promise<Draft> {
        const query = `
      INSERT INTO "draft" (user_id, form_data, last_modified, template_type)
      VALUES ($1, $2, CURRENT_TIMESTAMP, $3)
      RETURNING id, user_id, form_data, last_modified, template_type
    `;
        const result = await this.pool.query(query, [userId, formData, templateType]);
        return this.mapDraftToRow(result.rows[0]);
    }

    public async getDraftsByUserId(userId: number): Promise<Draft[]> {
        const query = `
      SELECT id, user_id, form_data, last_modified, template_type
      FROM "draft"
      WHERE user_id = $1
      ORDER BY last_modified DESC
    `;
        const result = await this.pool.query(query, [userId]);
        return result.rows.map(row => this.mapDraftToRow(row));
    }

    public async getDraftById(id: number, userId: number): Promise<Draft | null> {
        const query = `
      SELECT id, user_id, form_data, last_modified, template_type
      FROM "draft"
      WHERE id = $1 AND user_id = $2
    `;
        const result = await this.pool.query(query, [id, userId]);
        if (result.rows.length === 0) return null;
        return this.mapDraftToRow(result.rows[0]);
    }

    public async updateDraft(
        id: number,
        userId: number,
        formData: any
    ): Promise<Draft | null> {
        const query = `
      UPDATE "draft"
      SET form_data = $1, last_modified = CURRENT_TIMESTAMP
      WHERE id = $2 AND user_id = $3
      RETURNING id, user_id, form_data, last_modified, template_type
    `;
        const result = await this.pool.query(query, [formData, id, userId]);
        if (result.rows.length === 0) return null;
        return this.mapDraftToRow(result.rows[0]);
    }

    public async deleteDraft(id: number, userId: number): Promise<boolean> {
        const query = `
      DELETE FROM "draft"
      WHERE id = $1 AND user_id = $2
    `;
        const result = await this.pool.query(query, [id, userId]);
        return (result.rowCount ?? 0) > 0;
    }
}
