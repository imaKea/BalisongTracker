-- BalisongTracker: Community posts
-- Run via Supabase CLI or SQL Editor

CREATE TABLE IF NOT EXISTS community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  excerpt text,
  image_url text,
  image_path text,
  category text NOT NULL DEFAULT 'discussion',
  visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'followers', 'private')),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft', 'hidden')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS community_posts_author_idx ON community_posts (author_id);
CREATE INDEX IF NOT EXISTS community_posts_created_idx ON community_posts (created_at DESC);
CREATE INDEX IF NOT EXISTS community_posts_visibility_idx ON community_posts (visibility);
CREATE INDEX IF NOT EXISTS community_posts_category_idx ON community_posts (category);

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION update_community_posts_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_community_posts_updated_at BEFORE UPDATE ON community_posts FOR EACH ROW EXECUTE FUNCTION update_community_posts_updated_at();