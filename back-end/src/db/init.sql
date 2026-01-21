CREATE TABLE IF NOT EXISTS "user" (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    username TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE);


CREATE INDEX IF NOT EXISTS user_email_idx ON "user"(email);


CREATE TABLE IF NOT EXISTS "session" (
    id TEXT NOT NULL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id),
    expires_at INTEGER NOT NULL
);


CREATE TABLE IF NOT EXISTS "email_verification_request" (
    id TEXT NOT NULL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id),
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at INTEGER NOT NULL
);


CREATE TABLE IF NOT EXISTS "password_reset_session" (
    id TEXT NOT NULL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id),
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    email_verified INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "document" (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id),
    document_name TEXT NOT NULL,
    file_content BYTEA NOT NULL,
    mime_type TEXT NOT NULL DEFAULT 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    file_size INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS document_user_id_idx ON "document"(user_id);

CREATE TABLE IF NOT EXISTS profile (
  user_id INTEGER PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  job_title TEXT,
  department TEXT,
  avatar_mime_type TEXT,
  avatar_data BYTEA
);

CREATE INDEX IF NOT EXISTS profile_user_id_idx ON profile(user_id);

-- Document sharing table: tracks which users have access to which documents
CREATE TABLE IF NOT EXISTS "document_share" (
    id SERIAL PRIMARY KEY,
    document_id INTEGER NOT NULL REFERENCES "document"(id) ON DELETE CASCADE,
    owner_user_id INTEGER NOT NULL REFERENCES "user"(id),
    shared_with_user_id INTEGER NOT NULL REFERENCES "user"(id),
    shared_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    permission TEXT NOT NULL DEFAULT 'view',
    UNIQUE(document_id, shared_with_user_id)
);

CREATE INDEX IF NOT EXISTS document_share_shared_with_idx ON "document_share"(shared_with_user_id);
CREATE INDEX IF NOT EXISTS document_share_document_idx ON "document_share"(document_id);

CREATE TABLE IF NOT EXISTS "draft" (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    form_data JSONB NOT NULL DEFAULT '{}',
    last_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    template_type TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS draft_user_id_idx ON "draft"(user_id);
