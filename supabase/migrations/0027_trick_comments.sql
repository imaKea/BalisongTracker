-- Trick comments (with optional video link)

CREATE TABLE IF NOT EXISTS trick_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trick_id uuid NOT NULL REFERENCES tricks(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  video_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS trick_comments_trick_idx ON trick_comments (trick_id, created_at DESC);
CREATE INDEX IF NOT EXISTS trick_comments_author_idx ON trick_comments (author_id);

ALTER TABLE trick_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Trick comments readable" ON trick_comments;
DROP POLICY IF EXISTS "Users can create trick comments" ON trick_comments;
DROP POLICY IF EXISTS "Users can update own trick comments" ON trick_comments;
DROP POLICY IF EXISTS "Users can delete own trick comments" ON trick_comments;

CREATE POLICY "Trick comments readable" ON trick_comments
  FOR SELECT USING (deleted_at IS NULL);

CREATE POLICY "Users can create trick comments" ON trick_comments
  FOR INSERT WITH CHECK (author_id = auth.uid());

CREATE POLICY "Users can update own trick comments" ON trick_comments
  FOR UPDATE USING (author_id = auth.uid()) WITH CHECK (author_id = auth.uid());

CREATE POLICY "Users can delete own trick comments" ON trick_comments
  FOR DELETE USING (author_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE trick_comments TO anon, authenticated;
