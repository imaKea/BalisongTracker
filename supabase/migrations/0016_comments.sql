-- BalisongTracker: Comments and Replies
-- Run via Supabase CLI or SQL Editor

CREATE TABLE IF NOT EXISTS comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  excerpt text,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'edited', 'deleted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS comments_post_id_idx ON comments (post_id);
CREATE INDEX IF NOT EXISTS comments_author_id_idx ON comments (author_id);
CREATE INDEX IF NOT EXISTS comments_created_idx ON comments (created_at DESC);

-- Replies table (replies are also comments with a parent_id)
-- We'll use self-referencing within the comments table for simplicity
-- A reply is a comment where parent_id is not null

-- Add parent_id to comments for reply hierarchy
ALTER TABLE comments ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES comments(id) ON DELETE CASCADE;

-- Update trigger for updated_at
CREATE OR REPLACE FUNCTION update_comments_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_comments_updated_at BEFORE UPDATE ON comments FOR EACH ROW EXECUTE FUNCTION update_comments_updated_at();

-- Comments are publicly readable if the parent post is visible
DROP POLICY IF EXISTS "Comments are readable if post is visible" ON comments;
DROP POLICY IF EXISTS "Authenticated users can create comments" ON comments;
DROP POLICY IF EXISTS "Authors can edit own comments" ON comments;
DROP POLICY IF EXISTS "Authors can delete own comments" ON comments;
CREATE POLICY "Comments are readable if post is visible"
  ON comments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM community_posts p
      WHERE p.id = comments.post_id
      AND (p.status = 'published' AND p.deleted_at IS NULL)
    )
    AND comments.status != 'deleted'
  );

-- Users can create comments on visible posts
CREATE POLICY "Authenticated users can create comments"
  ON comments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.deleted_at IS NULL
      AND p.is_banned = false
    )
    AND EXISTS (
      SELECT 1 FROM community_posts p
      WHERE p.id = comments.post_id
      AND (p.status = 'published' AND p.deleted_at IS NULL)
    )
  );

-- Authors can edit their own comments
CREATE POLICY "Authors can edit own comments"
  ON comments FOR UPDATE
  USING (author_id = auth.uid());

-- Authors can delete their own comments
CREATE POLICY "Authors can delete own comments"
  ON comments FOR DELETE
  USING (author_id = auth.uid());