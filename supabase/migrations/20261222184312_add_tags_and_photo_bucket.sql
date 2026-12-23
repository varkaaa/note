/*
# Add tags to notes and create private photo storage bucket

1. Modified Tables
- `notes`
  - add `tags` (text array, not null, default empty) — user-defined labels for filtering

2. Storage
- Create private bucket `note-photos` (public access OFF).
- Storage policies scoped to authenticated users: each user may manage objects
  only under their own `user_id/` folder. The path convention is
  `{user_id}/{note_id}/{filename}` and policies enforce the first path segment equals auth.uid().

3. Security
- Enable RLS-aware policies on storage.objects for the bucket:
  SELECT / INSERT / UPDATE / DELETE for authenticated, owner-folder scoped.
- Allow authenticated to read only objects in their own folder (private bucket).
*/

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'notes' AND column_name = 'tags'
  ) THEN
    ALTER TABLE notes ADD COLUMN tags text[] NOT NULL DEFAULT '{}';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_notes_tags ON notes USING GIN (tags);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('note-photos', 'note-photos', false, 10485760, ARRAY['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif'])
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif'];

DROP POLICY IF EXISTS "photos_select_own_folder" ON storage.objects;
CREATE POLICY "photos_select_own_folder" ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'note-photos' AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "photos_insert_own_folder" ON storage.objects;
CREATE POLICY "photos_insert_own_folder" ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'note-photos' AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "photos_update_own_folder" ON storage.objects;
CREATE POLICY "photos_update_own_folder" ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'note-photos' AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'note-photos' AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "photos_delete_own_folder" ON storage.objects;
CREATE POLICY "photos_delete_own_folder" ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'note-photos' AND (storage.foldername(name))[1] = auth.uid()::text
);
