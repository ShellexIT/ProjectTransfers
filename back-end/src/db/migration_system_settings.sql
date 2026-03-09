-- Migration to add system_settings and system_settings_audit tables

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
