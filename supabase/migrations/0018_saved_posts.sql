-- Saved community posts

CREATE TABLE IF NOT EXISTS saved_posts (
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, post_id)
);

CREATE INDEX IF NOT EXISTS saved_posts_user_idx ON saved_posts (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS saved_posts_post_idx ON saved_posts (post_id);

ALTER TABLE saved_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own saved posts" ON saved_posts;
DROP POLICY IF EXISTS "Users can save posts" ON saved_posts;
DROP POLICY IF EXISTS "Users can unsave posts" ON saved_posts;

CREATE POLICY "Users can view own saved posts" ON saved_posts
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users can save posts" ON saved_posts
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can unsave posts" ON saved_posts
  FOR DELETE USING (user_id = auth.uid());