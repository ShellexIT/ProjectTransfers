-- =============================================================
-- SDA Database Schema
-- This file is mounted into /docker-entrypoint-initdb.d/ and
-- is executed automatically when the sda-db container first
-- starts with an empty data volume.
-- =============================================================


-- -------------------------------------------------------------
-- Users
-- -------------------------------------------------------------
DO $$
DECLARE
    AUTH_LOCAL    CONSTANT TEXT := 'local';
    AUTH_AZURE_AD CONSTANT TEXT := 'azure_ad';
BEGIN
    EXECUTE format($sql$
        CREATE TABLE IF NOT EXISTS "user" (
            id SERIAL PRIMARY KEY,
            email TEXT NOT NULL,
            username TEXT NOT NULL,
            password_hash TEXT,                                 -- NULL for azure_ad users
            email_verified BOOLEAN NOT NULL DEFAULT FALSE,
            auth_provider TEXT NOT NULL DEFAULT %L,
            azure_ad_id TEXT,
            display_name TEXT,
            azure_groups JSONB DEFAULT '[]'::jsonb,
            role TEXT DEFAULT 'user',
            last_login_at TIMESTAMP DEFAULT NOW(),
            created_at TIMESTAMP DEFAULT NOW(),

            CONSTRAINT user_azure_ad_id_unique UNIQUE (azure_ad_id),
            CONSTRAINT user_auth_provider_check CHECK (auth_provider IN (%L, %L)),
            CONSTRAINT user_auth_data_check CHECK (
                (auth_provider = %L AND password_hash IS NOT NULL AND password_hash <> '') OR
                (auth_provider = %L AND azure_ad_id   IS NOT NULL AND azure_ad_id   <> '')
            )
        )
    $sql$,
        AUTH_LOCAL,       -- DEFAULT %L
        AUTH_LOCAL,       -- IN (%L, ...)
        AUTH_AZURE_AD,    -- IN (..., %L)
        AUTH_LOCAL,       -- auth_data_check local branch
        AUTH_AZURE_AD     -- auth_data_check azure branch
    );
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS user_email_provider_unique ON "user"(email, auth_provider);
CREATE INDEX IF NOT EXISTS user_email_idx          ON "user"(email);
CREATE INDEX IF NOT EXISTS user_azure_ad_id_idx    ON "user"(azure_ad_id) WHERE azure_ad_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS user_auth_provider_idx  ON "user"(auth_provider);
CREATE INDEX IF NOT EXISTS user_role_idx            ON "user"(role);
CREATE INDEX IF NOT EXISTS user_last_login_idx      ON "user"(last_login_at DESC);

COMMENT ON COLUMN "user".auth_provider  IS 'Authentication provider: local (username/password) or azure_ad (Microsoft SSO)';
COMMENT ON COLUMN "user".azure_ad_id   IS 'Azure AD Object ID (oid claim from token). Required for azure_ad provider.';
COMMENT ON COLUMN "user".password_hash IS 'Argon2 password hash. Required for local provider, NULL for azure_ad provider.';
COMMENT ON COLUMN "user".display_name  IS 'User display name. From Azure AD or defaults to username for local users.';
COMMENT ON COLUMN "user".azure_groups  IS 'JSON array of Azure AD group IDs the user belongs to. Updated on each login.';
COMMENT ON COLUMN "user".role          IS 'Application role mapped from Azure AD groups or set manually for local users.';
COMMENT ON COLUMN "user".last_login_at IS 'Timestamp of last successful login.';


-- -------------------------------------------------------------
-- Sessions
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "session" (
    id TEXT NOT NULL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id),
    expires_at INTEGER NOT NULL
);


-- -------------------------------------------------------------
-- Email verification
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "email_verification_request" (
    id TEXT NOT NULL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id),
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at INTEGER NOT NULL
);


-- -------------------------------------------------------------
-- Password reset
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "password_reset_session" (
    id TEXT NOT NULL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id),
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    email_verified INTEGER NOT NULL DEFAULT 0
);


-- -------------------------------------------------------------
-- Project folders
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "project_folder" (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, name)
);

CREATE INDEX IF NOT EXISTS project_folder_user_id_idx ON "project_folder"(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS project_folder_user_default_idx ON "project_folder"(user_id) WHERE is_default = TRUE;


-- -------------------------------------------------------------
-- Documents
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "document" (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id),
    project_id INTEGER REFERENCES "project_folder"(id) ON DELETE SET NULL,
    parent_id INTEGER REFERENCES "document"(id) ON DELETE SET NULL,
    document_name TEXT NOT NULL,
    file_content BYTEA NOT NULL,
    mime_type TEXT NOT NULL DEFAULT 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    file_size INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    archived_at TIMESTAMP,
    is_compressed BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS document_user_id_idx    ON "document"(user_id);
CREATE INDEX IF NOT EXISTS document_project_id_idx ON "document"(project_id);
CREATE INDEX IF NOT EXISTS document_archived_idx   ON "document"(user_id, archived);
CREATE INDEX IF NOT EXISTS document_archived_at_idx ON "document"(archived_at) WHERE archived = TRUE;

COMMENT ON COLUMN "document".archived       IS 'Indicates if the document has been archived';
COMMENT ON COLUMN "document".archived_at    IS 'Timestamp when the document was archived';
COMMENT ON COLUMN "document".is_compressed  IS 'Indicates if the file_content is compressed using gzip';


-- -------------------------------------------------------------
-- Document sharing
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "document_share" (
    id SERIAL PRIMARY KEY,
    document_id INTEGER NOT NULL REFERENCES "document"(id) ON DELETE CASCADE,
    owner_user_id INTEGER NOT NULL REFERENCES "user"(id),
    shared_with_user_id INTEGER NOT NULL REFERENCES "user"(id),
    shared_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    permission TEXT NOT NULL DEFAULT 'view',
    seen_at TIMESTAMP NULL,
    UNIQUE(document_id, shared_with_user_id)
);

CREATE INDEX IF NOT EXISTS document_share_shared_with_idx ON "document_share"(shared_with_user_id);
CREATE INDEX IF NOT EXISTS document_share_document_idx    ON "document_share"(document_id);

COMMENT ON COLUMN "document_share".seen_at IS 'Timestamp when the recipient acknowledged the share notification. NULL means unseen.';


-- -------------------------------------------------------------
-- Profiles
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "profile" (
    user_id INTEGER PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
    job_title TEXT,
    department TEXT,
    avatar_mime_type TEXT,
    avatar_data BYTEA
);

CREATE INDEX IF NOT EXISTS profile_user_id_idx ON "profile"(user_id);


-- -------------------------------------------------------------
-- Drafts
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "draft" (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    form_data JSONB NOT NULL DEFAULT '{}',
    last_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS draft_user_id_idx ON "draft"(user_id);


-- -------------------------------------------------------------
-- Template favourites
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "template_favorite" (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    template_name TEXT NOT NULL,
    template_path TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, template_name, template_path)
);

CREATE INDEX IF NOT EXISTS template_favorite_user_id_idx       ON "template_favorite"(user_id);
CREATE INDEX IF NOT EXISTS template_favorite_template_name_idx ON "template_favorite"(template_name);
CREATE INDEX IF NOT EXISTS template_favorite_created_at_idx    ON "template_favorite"(created_at DESC);

COMMENT ON TABLE  "template_favorite"             IS 'Stores user favorite templates';
COMMENT ON COLUMN "template_favorite".user_id      IS 'Reference to the user who favorited the template';
COMMENT ON COLUMN "template_favorite".template_name IS 'Name of the favorited template file';
COMMENT ON COLUMN "template_favorite".template_path IS 'Full path of the favorited template';
COMMENT ON COLUMN "template_favorite".created_at   IS 'When the template was favorited';


-- -------------------------------------------------------------
-- System settings
-- -------------------------------------------------------------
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


-- -------------------------------------------------------------
-- Role auditing
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "user_role_audit" (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    old_role TEXT,
    new_role TEXT NOT NULL,
    changed_by INTEGER REFERENCES "user"(id) ON DELETE SET NULL,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS user_role_audit_user_id_idx ON "user_role_audit"(user_id);


-- -------------------------------------------------------------
-- Template builder
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "template" (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    category TEXT DEFAULT 'general',
    content_json JSONB NOT NULL DEFAULT '{}',
    placeholders JSONB NOT NULL DEFAULT '[]',
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT template_user_id_name_key UNIQUE (user_id, name)
);

CREATE INDEX IF NOT EXISTS template_user_id_idx       ON "template"(user_id);
CREATE INDEX IF NOT EXISTS template_category_idx      ON "template"(category);
CREATE INDEX IF NOT EXISTS template_is_published_idx  ON "template"(is_published) WHERE is_published = TRUE;
CREATE INDEX IF NOT EXISTS template_created_at_idx    ON "template"(created_at DESC);

COMMENT ON TABLE  "template"                IS 'User-created document templates built with the visual template builder';
COMMENT ON COLUMN "template".content_json   IS 'TipTap editor JSON state representing the document structure';
COMMENT ON COLUMN "template".placeholders   IS 'JSON array of placeholder field definitions extracted from the editor content';
COMMENT ON COLUMN "template".is_published   IS 'Whether the template is available for use in document generation';


-- -------------------------------------------------------------
-- Locked high-fidelity templates
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "locked_template" (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    template_blob BYTEA NOT NULL,
    placeholders JSONB NOT NULL DEFAULT '[]',
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS locked_template_user_id_idx    ON "locked_template"(user_id);
CREATE INDEX IF NOT EXISTS locked_template_created_at_idx ON "locked_template"(created_at DESC);

COMMENT ON TABLE "locked_template" IS 'User-saved high-fidelity templates that preserve original DOCX binary for locked preview mode';
COMMENT ON COLUMN "locked_template".template_blob IS 'Raw source DOCX content uploaded by the user';
COMMENT ON COLUMN "locked_template".placeholders IS 'JSON placeholder configuration used by the high-fidelity import page';


-- -------------------------------------------------------------
-- Triggers
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_last_login_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.last_login_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
