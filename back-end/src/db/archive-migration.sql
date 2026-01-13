-- Migration to add archive support to document table
-- This allows documents to be archived, compressed, and organized separately

ALTER TABLE "document" 
ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP,
ADD COLUMN IF NOT EXISTS is_compressed BOOLEAN NOT NULL DEFAULT FALSE;

-- Create index for archived documents to improve query performance
CREATE INDEX IF NOT EXISTS document_archived_idx ON "document"(user_id, archived);

-- Create index for archived_at to support time-based queries
CREATE INDEX IF NOT EXISTS document_archived_at_idx ON "document"(archived_at) WHERE archived = TRUE;

COMMENT ON COLUMN "document".archived IS 'Indicates if the document has been archived';
COMMENT ON COLUMN "document".archived_at IS 'Timestamp when the document was archived';
COMMENT ON COLUMN "document".is_compressed IS 'Indicates if the file_content is compressed using gzip';
