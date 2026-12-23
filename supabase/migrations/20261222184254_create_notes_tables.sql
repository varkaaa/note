/*
# Personal diary: notes with checklists, tags and photos

1. New Tables
- `notes`
  - `id` (uuid, primary key, default gen_random_uuid())
  - `user_id` (uuid, not null, defaults to the authenticated user, references auth.users on delete cascade)
  - `title` (text, not null, default '')
  - `content` (text, not null, default '') — free-form text body
  - `entry_date` (date, not null, default today) — the diary date of the entry
  - `mood` (text, nullable) — optional mood/emoji label
  - `is_pinned` (boolean, not null, default false)
  - `created_at` (timestamptz, default now())
  - `updated_at` (timestamptz, default now())
  - `deleted_at` (timestamptz, nullable) — soft delete so entries can be recovered
- `note_checklist_items`
  - `id` (uuid, primary key, default gen_random_uuid())
  - `note_id` (uuid, not null, references notes on delete cascade)
  - `user_id` (uuid, not null, defaults to the authenticated user)
  - `label` (text, not null)
  - `is_done` (boolean, not null, default false)
  - `position` (integer, not null, default 0)
  - `created_at` (timestamptz, default now())
- `note_photos`
  - `id` (uuid, primary key, default gen_random_uuid())
  - `note_id` (uuid, not null, references notes on delete cascade)
  - `user_id` (uuid, not null, defaults to the authenticated user)
  - `storage_path` (text, not null) — path inside the `note-photos` storage bucket
  - `position` (integer, not null, default 0)
  - `created_at` (timestamptz, default now())

2. Modified Tables
- none

3. Security
- Enable RLS on all three tables.
- Grant SELECT/INSERT/UPDATE/DELETE to `authenticated` only (the app requires sign-in).
- Owner-scoped CRUD policies on `notes` (auth.uid() = user_id).
- Checklist items and photos are scoped through their parent note (members of a note the user owns).
- Indexes on user_id, note_id for fast lookups.

4. Notes
- user_id defaults to auth.uid() so client inserts can omit it and still pass WITH CHECK.
- deleted_at enables soft-delete + trash restore in the UI without losing data.
- checklist/photo child policies use EXISTS through the parent note for ownership.
*/

CREATE TABLE IF NOT EXISTS notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  mood text,
  is_pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS note_checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  note_id uuid NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL,
  is_done boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS note_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  note_id uuid NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notes_user_updated ON notes (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_user_entry_date ON notes (user_id, entry_date DESC);
CREATE INDEX IF NOT EXISTS idx_checklist_note ON note_checklist_items (note_id, position);
CREATE INDEX IF NOT EXISTS idx_photos_note ON note_photos (note_id, position);

ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE note_checklist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE note_photos ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON notes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON note_checklist_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON note_photos TO authenticated;

DROP POLICY IF EXISTS "select_own_notes" ON notes;
CREATE POLICY "select_own_notes" ON notes FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_notes" ON notes;
CREATE POLICY "insert_own_notes" ON notes FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_notes" ON notes;
CREATE POLICY "update_own_notes" ON notes FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_notes" ON notes;
CREATE POLICY "delete_own_notes" ON notes FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_checklist_items" ON note_checklist_items;
CREATE POLICY "select_own_checklist_items" ON note_checklist_items FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM notes WHERE notes.id = note_checklist_items.note_id AND notes.user_id = auth.uid())
);

DROP POLICY IF EXISTS "insert_own_checklist_items" ON note_checklist_items;
CREATE POLICY "insert_own_checklist_items" ON note_checklist_items FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM notes WHERE notes.id = note_checklist_items.note_id AND notes.user_id = auth.uid())
);

DROP POLICY IF EXISTS "update_own_checklist_items" ON note_checklist_items;
CREATE POLICY "update_own_checklist_items" ON note_checklist_items FOR UPDATE
TO authenticated USING (
  EXISTS (SELECT 1 FROM notes WHERE notes.id = note_checklist_items.note_id AND notes.user_id = auth.uid())
)
WITH CHECK (
  EXISTS (SELECT 1 FROM notes WHERE notes.id = note_checklist_items.note_id AND notes.user_id = auth.uid())
);

DROP POLICY IF EXISTS "delete_own_checklist_items" ON note_checklist_items;
CREATE POLICY "delete_own_checklist_items" ON note_checklist_items FOR DELETE
TO authenticated USING (
  EXISTS (SELECT 1 FROM notes WHERE notes.id = note_checklist_items.note_id AND notes.user_id = auth.uid())
);

DROP POLICY IF EXISTS "select_own_note_photos" ON note_photos;
CREATE POLICY "select_own_note_photos" ON note_photos FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM notes WHERE notes.id = note_photos.note_id AND notes.user_id = auth.uid())
);

DROP POLICY IF EXISTS "insert_own_note_photos" ON note_photos;
CREATE POLICY "insert_own_note_photos" ON note_photos FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM notes WHERE notes.id = note_photos.note_id AND notes.user_id = auth.uid())
);

DROP POLICY IF EXISTS "update_own_note_photos" ON note_photos;
CREATE POLICY "update_own_note_photos" ON note_photos FOR UPDATE
TO authenticated USING (
  EXISTS (SELECT 1 FROM notes WHERE notes.id = note_photos.note_id AND notes.user_id = auth.uid())
)
WITH CHECK (
  EXISTS (SELECT 1 FROM notes WHERE notes.id = note_photos.note_id AND notes.user_id = auth.uid())
);

DROP POLICY IF EXISTS "delete_own_note_photos" ON note_photos;
CREATE POLICY "delete_own_note_photos" ON note_photos FOR DELETE
TO authenticated USING (
  EXISTS (SELECT 1 FROM notes WHERE notes.id = note_photos.note_id AND notes.user_id = auth.uid())
);
