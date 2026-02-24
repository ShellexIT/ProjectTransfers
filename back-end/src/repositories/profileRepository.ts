import { Pool } from "pg";

export interface Profile {
  userId: number;
  jobTitle: string | null;
  department: string | null;
  avatarMimeType: string | null;
  avatarData: Buffer | null;
}

export interface ProfileUpdate {
  jobTitle?: string | null;
  department?: string | null;
  avatarMimeType?: string | null;
  avatarData?: Buffer | null;
  clearAvatar?: boolean; 
}

export class ProfileRepository {
    constructor(private readonly pool: Pool) { }

    async upsert(userId: number, data: ProfileUpdate): Promise<Profile> {
        const sql = `
      INSERT INTO profile (user_id, job_title, department, avatar_data, avatar_mime_type)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (user_id) DO UPDATE SET
        job_title = COALESCE(EXCLUDED.job_title, profile.job_title),
        department = COALESCE(EXCLUDED.department, profile.department),
        avatar_data = CASE WHEN $6 THEN NULL ELSE COALESCE(EXCLUDED.avatar_data, profile.avatar_data) END,
        avatar_mime_type = CASE WHEN $6 THEN NULL ELSE COALESCE(EXCLUDED.avatar_mime_type, profile.avatar_mime_type) END
        
      RETURNING user_id, job_title, department, avatar_mime_type;
    `;

        const values = [
            userId,
            data.jobTitle ?? null,
            data.department ?? null,
            data.avatarData ?? null,
            data.avatarMimeType ?? null,
            data.clearAvatar ?? false,
        ];

        const result = await this.pool.query(sql, values);
        return this.mapRowToProfile(result.rows[0]);
    }

    /**
     * Fetches profile metadata WITHOUT the avatar blob.
     * Use this for general profile loading (fast).
     */
    async findByUserId(userId: number): Promise<Profile | null> {
        const result = await this.pool.query(
            `SELECT user_id, job_title, department, avatar_mime_type
                FROM profile WHERE user_id = $1`, [userId]);
        return result.rowCount ? this.mapRowToProfile(result.rows[0]) : null;
    }

    /**
     * Fetches ONLY the avatar data and mime type.
     * Use this exclusively for the avatar endpoint.
     */
    async findAvatarByUserId(userId: number): Promise<Pick<Profile, "avatarData" | "avatarMimeType"> | null> {
        const result = await this.pool.query(
            `SELECT avatar_data, avatar_mime_type
                FROM profile WHERE user_id = $1`, [userId]);
        if (!result.rowCount) return null;
        return {
            avatarData: result.rows[0].avatar_data,
            avatarMimeType: result.rows[0].avatar_mime_type,
        };
    }

    private mapRowToProfile(row: any): Profile {
        return {
            userId: row.user_id,
            jobTitle: row.job_title,
            department: row.department,
            avatarMimeType: row.avatar_mime_type,
            avatarData: row.avatar_data ?? null,
        };
    }
}