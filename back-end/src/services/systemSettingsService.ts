// services/systemSettingsService.ts
import { Pool } from "pg";

export interface SystemSetting {
    setting_key: string;
    setting_value: any;
    description: string;
    updated_at: Date;
    updated_by: number | null;
}

export interface AuditLogEntry {
    id: number;
    setting_key: string;
    old_value: any;
    new_value: any;
    changed_by: number | null;
    changed_at: Date;
}

export class SystemSettingsService {
    private readonly db: Pool;
    private cache: Map<string, any> = new Map();
    private lastCacheUpdate: number = 0;
    private readonly CACHE_TTL_MS = 60000; // Cache for 1 minute

    constructor(db: Pool) {
        this.db = db;
        // Initialize defaults async (don't block construction)
        this.initializeDefaults().catch(err => {
            console.error("[SystemSettingsService] Initialization failed", err);
        });
    }

    /**
     * Initializes default settings if they don't exist in the database.
     * Also ensures the tables actually exist.
     */
    private async initializeDefaults(retries = 3): Promise<void> {
        // Wait a brief moment on startup to ensure DB is fully ready and connections are available
        await new Promise(resolve => setTimeout(resolve, 3000));

        const defaults: { key: string; value: any; desc: string }[] = [
            {
                key: 'MAINTENANCE_MODE',
                value: false,
                desc: 'Put the application into maintenance mode. Only administrators will be able to log in.'
            },
            {
                key: 'MAX_DOCUMENTS_PER_USER',
                value: 0,
                desc: 'Maximum number of documents a single user can store. Set to 0 for unlimited.'
            },
            {
                key: 'MAX_UPLOAD_SIZE_MB',
                value: 0,
                desc: 'Maximum file size (in megabytes) that users are allowed to upload for document generation. Set to 0 for unlimited.'
            },
            {
                key: 'DEFAULT_USER_ROLE',
                value: 'Viewer',
                desc: 'The default role assigned to any new user who signs up or is invited without a specific role.'
            },
        ];

        for (let attempt = 1; attempt <= retries; attempt++) {
            try {
                // 1. Ensure tables exist before trying to use them
                await this.db.query(`
                    CREATE TABLE IF NOT EXISTS "system_settings" (
                        setting_key TEXT PRIMARY KEY,
                        setting_value JSONB NOT NULL,
                        description TEXT,
                        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        updated_by INTEGER REFERENCES "user"(id) ON DELETE SET NULL
                    );

                    CREATE TABLE IF NOT EXISTS "system_settings_audit" (
                        id SERIAL PRIMARY KEY,
                        setting_key TEXT NOT NULL,
                        old_value JSONB,
                        new_value JSONB NOT NULL,
                        changed_by INTEGER REFERENCES "user"(id) ON DELETE SET NULL,
                        changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    );

                    CREATE INDEX IF NOT EXISTS system_settings_audit_key_idx ON "system_settings_audit"(setting_key);
                `);

                // 2. Insert default settings using JSON.stringify to ensure valid JSONB
                for (const def of defaults) {
                    await this.db.query(
                        `INSERT INTO "system_settings" (setting_key, setting_value, description) 
                         VALUES ($1, $2::jsonb, $3) 
                         ON CONFLICT (setting_key) DO NOTHING`,
                        [def.key, JSON.stringify(def.value), def.desc]
                    );
                }
                console.log("[SystemSettingsService] Default settings initialized successfully on attempt " + attempt);
                // Warm the cache
                await this.refreshCache();
                return; // Success, exit the retry loop
            } catch (error) {
                console.error(`[SystemSettingsService] Error initializing default settings (Attempt ${attempt}/${retries}):`, error);
                if (attempt < retries) {
                    // Wait before retrying
                    await new Promise(resolve => setTimeout(resolve, 5000));
                }
            }
        }
    }

    /**
     * Refreshes the in-memory cache of all settings.
     */
    private async refreshCache(): Promise<void> {
        const result = await this.db.query('SELECT setting_key, setting_value FROM "system_settings"');
        const newCache = new Map<string, any>();

        for (const row of result.rows) {
            newCache.set(row.setting_key, row.setting_value);
        }

        this.cache = newCache;
        this.lastCacheUpdate = Date.now();
    }

    /**
     * Ensures the cache is fresh before returning data.
     */
    private async ensureCache(): Promise<void> {
        if (Date.now() - this.lastCacheUpdate > this.CACHE_TTL_MS) {
            await this.refreshCache();
        }
    }

    /**
     * Get a single setting by key, using the cache if possible.
     */
    async getSetting(key: string): Promise<any> {
        await this.ensureCache();
        return this.cache.get(key);
    }

    /**
     * Get all settings from the database (bypasses cache for admin view)
     */
    async getAllSettings(): Promise<SystemSetting[]> {
        const result = await this.db.query('SELECT * FROM "system_settings" ORDER BY setting_key ASC');
        return result.rows;
    }

    /**
     * Update a batch of settings, recording audit logs for each.
     */
    async updateSettings(updates: { key: string; value: any }[], userId: number): Promise<void> {
        const client = await this.db.connect();

        try {
            await client.query('BEGIN');

            for (const update of updates) {
                // 1. Get current value for audit logging
                const currentRes = await client.query(
                    'SELECT setting_value FROM "system_settings" WHERE setting_key = $1',
                    [update.key]
                );

                const oldValue = currentRes.rows.length > 0 ? currentRes.rows[0].setting_value : null;

                // Skip if value hasn't actually changed
                if (JSON.stringify(oldValue) === JSON.stringify(update.value)) {
                    continue;
                }

                // 2. Update the setting
                await client.query(
                    `UPDATE "system_settings" 
                     SET setting_value = $1, updated_at = CURRENT_TIMESTAMP, updated_by = $2 
                     WHERE setting_key = $3`,
                    [update.value, userId, update.key]
                );

                // 3. Insert audit log
                await client.query(
                    `INSERT INTO "system_settings_audit" (setting_key, old_value, new_value, changed_by) 
                     VALUES ($1, $2, $3, $4)`,
                    [update.key, oldValue, update.value, userId]
                );
            }

            await client.query('COMMIT');

            // Force cache refresh on next read
            this.lastCacheUpdate = 0;

        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Get recent audit logs
     */
    async getAuditLogs(limit: number = 50, offset: number = 0): Promise<any[]> {
        const result = await this.db.query(`
            SELECT 
                a.id, a.setting_key, a.old_value, a.new_value, a.changed_at,
                u.email as changed_by_email, u.username as changed_by_username
            FROM "system_settings_audit" a
            LEFT JOIN "user" u ON a.changed_by = u.id
            ORDER BY a.changed_at DESC
            LIMIT $1 OFFSET $2
        `, [limit, offset]);

        return result.rows;
    }
}
