-- ============================================================
-- Migration: Template Builder
-- Description: Creates the template table for storing 
--              user-created document templates with TipTap 
--              editor content and placeholder metadata.
-- Run: psql "your_connection_string" -f migration_template_builder.sql
-- ============================================================

CREATE TABLE public.template (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    category TEXT DEFAULT 'general',

    -- TipTap editor JSON content (the full editor state)
    content_json JSONB NOT NULL DEFAULT '{}',

    -- Extracted placeholder fields metadata
    -- Example: [{ "key": "client_name", "label": "Client Name", "type": "text", "required": true, "defaultValue": "", "options": [] }]
    placeholders JSONB NOT NULL DEFAULT '[]',

    -- Status
    is_published BOOLEAN DEFAULT FALSE NOT NULL,

    -- Timestamps
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Comments
COMMENT ON TABLE public.template IS 'User-created document templates built with the visual template builder';
COMMENT ON COLUMN public.template.content_json IS 'TipTap editor JSON state representing the document structure';
COMMENT ON COLUMN public.template.placeholders IS 'JSON array of placeholder field definitions extracted from the editor content';
COMMENT ON COLUMN public.template.is_published IS 'Whether the template is available for use in document generation';

-- Indexes
CREATE INDEX template_user_id_idx ON public.template USING btree (user_id);
CREATE INDEX template_category_idx ON public.template USING btree (category);
CREATE INDEX template_is_published_idx ON public.template USING btree (is_published) WHERE (is_published = TRUE);
CREATE INDEX template_created_at_idx ON public.template USING btree (created_at DESC);

-- Unique constraint: user can't have two templates with the same name
ALTER TABLE ONLY public.template
    ADD CONSTRAINT template_user_id_name_key UNIQUE (user_id, name);

-- Foreign key
ALTER TABLE ONLY public.template
    ADD CONSTRAINT template_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."user"(id) ON DELETE CASCADE;