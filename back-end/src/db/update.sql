-- Azure AD Integration Migration
BEGIN;

-- Define constants for auth providers
DO $$
DECLARE
  AUTH_PROVIDER_LOCAL CONSTANT TEXT := 'local';
  AUTH_PROVIDER_AZURE CONSTANT TEXT := 'azure_ad';
BEGIN
  -- Auth provider column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user' AND column_name = 'auth_provider'
  ) THEN
    EXECUTE format('ALTER TABLE "user" ADD COLUMN auth_provider TEXT NOT NULL DEFAULT %L', AUTH_PROVIDER_LOCAL);
  END IF;

  -- Additional columns
  ALTER TABLE "user" 
    ADD COLUMN IF NOT EXISTS azure_ad_id TEXT,
    ADD COLUMN IF NOT EXISTS display_name TEXT,
    ADD COLUMN IF NOT EXISTS azure_groups JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'user',
    ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();

  -- Data integrity check
  IF EXISTS (
    SELECT 1 FROM "user" WHERE password_hash IS NULL OR password_hash = ''
  ) THEN
    RAISE EXCEPTION 'Cannot migrate: Found users without password_hash. Please fix data integrity first.';
  END IF;

  -- Make password_hash nullable
  ALTER TABLE "user" ALTER COLUMN password_hash DROP NOT NULL;

  -- Constraints
  ALTER TABLE "user" 
    ADD CONSTRAINT IF NOT EXISTS user_azure_ad_id_unique 
    UNIQUE (azure_ad_id);

  EXECUTE format(
    'ALTER TABLE "user" ADD CONSTRAINT IF NOT EXISTS user_auth_provider_check CHECK (auth_provider IN (%L, %L))',
    AUTH_PROVIDER_LOCAL, AUTH_PROVIDER_AZURE
  );

  EXECUTE format(
    'ALTER TABLE "user" ADD CONSTRAINT IF NOT EXISTS user_auth_data_check CHECK ((auth_provider = %L AND password_hash IS NOT NULL AND password_hash <> '''''''') OR (auth_provider = %L AND azure_ad_id IS NOT NULL AND azure_ad_id <> ''''''''))',
    AUTH_PROVIDER_LOCAL, AUTH_PROVIDER_AZURE
  );

  -- Indexes
  CREATE UNIQUE INDEX IF NOT EXISTS user_email_provider_unique 
    ON "user"(email, auth_provider);

  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_email_key'
  ) THEN
    ALTER TABLE "user" DROP CONSTRAINT user_email_key;
  END IF;

  CREATE INDEX IF NOT EXISTS user_azure_ad_id_idx 
    ON "user"(azure_ad_id) 
    WHERE azure_ad_id IS NOT NULL;

  CREATE INDEX IF NOT EXISTS user_auth_provider_idx 
    ON "user"(auth_provider);

  CREATE INDEX IF NOT EXISTS user_role_idx 
    ON "user"(role);

  CREATE INDEX IF NOT EXISTS user_last_login_idx 
    ON "user"(last_login_at DESC);

  DROP INDEX IF EXISTS user_email_idx;
  CREATE INDEX user_email_idx ON "user"(email);

  -- Data migration
  UPDATE "user" 
  SET created_at = NOW() - (id || ' seconds')::INTERVAL 
  WHERE created_at IS NULL;

  EXECUTE format(
    'UPDATE "user" SET display_name = username WHERE display_name IS NULL AND auth_provider = %L',
    AUTH_PROVIDER_LOCAL
  );
END $$;




-- Column comments
COMMENT ON COLUMN "user".auth_provider IS 'Authentication provider: local (username/password) or azure_ad (Microsoft SSO)';
COMMENT ON COLUMN "user".azure_ad_id IS 'Azure AD Object ID (oid claim from token). Required for azure_ad provider.';
COMMENT ON COLUMN "user".password_hash IS 'Argon2 password hash. Required for local provider, NULL for azure_ad provider.';
COMMENT ON COLUMN "user".display_name IS 'User display name. From Azure AD or defaults to username for local users.';
COMMENT ON COLUMN "user".azure_groups IS 'JSON array of Azure AD group IDs the user belongs to. Updated on each login.';
COMMENT ON COLUMN "user".role IS 'Application role mapped from Azure AD groups or set manually for local users.';
COMMENT ON COLUMN "user".last_login_at IS 'Timestamp of last successful login.';


-- Trigger function for login timestamp
CREATE OR REPLACE FUNCTION update_last_login_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.last_login_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMIT;

-- Project Folder Table
BEGIN;
DO $$
BEGIN
IF NOT EXISTS (
  SELECT 1 FROM information_schema.tables 
  WHERE table_name = 'project_folder'
) THEN
  EXECUTE '
    CREATE TABLE IF NOT EXISTS "project_folder" (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, name)
    )';
END IF;

IF NOT EXISTS (
  SELECT 1 FROM information_schema.columns 
  WHERE table_name = 'document' AND column_name = 'project_id'
) THEN
  EXECUTE '
    ALTER TABLE "document" 
    ADD COLUMN project_id INTEGER REFERENCES "project_folder"(id) ON DELETE SET NULL';
END IF;

IF NOT EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_name = 'document' AND column_name = 'parent_id'
) THEN
  EXECUTE 'ALTER TABLE "document" ADD COLUMN parent_id INTEGER REFERENCES "document"(id) ON DELETE SET NULL';
END IF;

-- Indexes
  EXECUTE 'CREATE INDEX IF NOT EXISTS project_folder_user_id_idx ON "project_folder"(user_id)';
  EXECUTE 'CREATE UNIQUE INDEX IF NOT EXISTS project_folder_user_default_idx ON "project_folder"(user_id) WHERE is_default = TRUE';
  EXECUTE 'CREATE INDEX IF NOT EXISTS document_project_id_idx ON "document"(project_id)';
END $$;

COMMIT;

-- Drafts table migration

-- Drafts table migration

-- Drafts table migration
CREATE TABLE IF NOT EXISTS "draft" (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    form_data JSONB NOT NULL DEFAULT '{}',
    last_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS draft_user_id_idx ON "draft"(user_id);

-- Migration: Add template favorites functionality
-- This migration adds a table to track user favorite templates

BEGIN;

CREATE TABLE IF NOT EXISTS "template_favorite" (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    template_name TEXT NOT NULL,
    template_path TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, template_name, template_path)
);

CREATE INDEX IF NOT EXISTS template_favorite_user_id_idx ON "template_favorite"(user_id);
CREATE INDEX IF NOT EXISTS template_favorite_template_name_idx ON "template_favorite"(template_name);
CREATE INDEX IF NOT EXISTS template_favorite_created_at_idx ON "template_favorite"(created_at DESC);

COMMENT ON TABLE "template_favorite" IS 'Stores user favorite templates';
COMMENT ON COLUMN "template_favorite".user_id IS 'Reference to the user who favorited the template';
COMMENT ON COLUMN "template_favorite".template_name IS 'Name of the favorited template file';
COMMENT ON COLUMN "template_favorite".template_path IS 'Full path of the favorited template';
COMMENT ON COLUMN "template_favorite".created_at IS 'When the template was favorited';

COMMIT;

-- Document Permission Table
-- This migration adds document access control functionality for admin users

BEGIN;

CREATE TABLE IF NOT EXISTS "document_permission" (
    id SERIAL PRIMARY KEY,
    document_id INTEGER NOT NULL REFERENCES "document"(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    granted_by INTEGER REFERENCES "user"(id) ON DELETE SET NULL,
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(document_id, user_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS document_permission_document_id_idx ON "document_permission"(document_id);
CREATE INDEX IF NOT EXISTS document_permission_user_id_idx ON "document_permission"(user_id);
CREATE INDEX IF NOT EXISTS document_permission_granted_by_idx ON "document_permission"(granted_by);
CREATE INDEX IF NOT EXISTS document_permission_granted_at_idx ON "document_permission"(granted_at DESC);

-- Table and column comments
COMMENT ON TABLE "document_permission" IS 'Tracks document access permissions granted by admins';
COMMENT ON COLUMN "document_permission".document_id IS 'Reference to the document';
COMMENT ON COLUMN "document_permission".user_id IS 'User who has been granted access';
COMMENT ON COLUMN "document_permission".granted_by IS 'Admin user who granted the access';
COMMENT ON COLUMN "document_permission".granted_at IS 'Timestamp when access was granted';

COMMIT;



