import { Pool } from "pg";

export interface Profile {
  userId: number;
  phone: string | null;
  jobTitle: string | null;
  department: string | null;
  avatarMimeType: string | null;
  avatarData: Buffer | null;
}

export interface ProfileUpdate {
  phone?: string | null;
  jobTitle?: string | null;
  department?: string | null;
  avatarMimeType?: string | null;
  avatarData?: Buffer | null;
}

export class ProfileRepository {
    constructor(private readonly pool: Pool) { }

    async upsert(userId: number, data: ProfileUpdate): Promise<Profile> {
        const sql = `
      INSERT INTO profile (user_id, phone, job_title, department, avatar_data, avatar_mime_type, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        phone = COALESCE(EXCLUDED.phone, profile.phone),
        job_title = COALESCE(EXCLUDED.job_title, profile.job_title),
        department = COALESCE(EXCLUDED.department, profile.department),
        avatar_data = COALESCE(EXCLUDED.avatar_data, profile.avatar_data),
        avatar_mime_type = COALESCE(EXCLUDED.avatar_mime_type, profile.avatar_mime_type),
        updated_at = NOW()
      RETURNING user_id, phone, job_title, department, avatar_mime_type, avatar_data;
    `;

        const values = [
            userId,
            data.phone ?? null,
            data.jobTitle ?? null,
            data.department ?? null,
            data.avatarData ?? null,
            data.avatarMimeType ?? null,
        ];

        const result = await this.pool.query(sql, values);
        return this.mapRowToProfile(result.rows[0]);
    }

    async findByUserId(userId: number): Promise<Profile | null> {
        const result = await this.pool.query(
            `SELECT user_id, phone, job_title, department, avatar_mime_type, avatar_data, updated_at
                FROM profile WHERE user_id = $1`, [userId]);
        return result.rowCount ? this.mapRowToProfile(result.rows[0]) : null;
    }

    private mapRowToProfile(row: any): Profile {
        return {
            userId: row.user_id,
            phone: row.phone,
            jobTitle: row.job_title,
            department: row.department,
            avatarMimeType: row.avatar_mime_type,
            avatarData: row.avatar_data,
        };
    }
}
