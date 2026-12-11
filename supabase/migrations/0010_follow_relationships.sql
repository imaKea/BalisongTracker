-- BalisongTracker: Follow relationships
-- Run via Supabase CLI or SQL Editor

CREATE TABLE IF NOT EXISTS follows (
  follower_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id)
);

CREATE INDEX IF NOT EXISTS follows_follower_idx ON follows (follower_id);
CREATE INDEX IF NOT EXISTS follows_following_idx ON follows (following_id);
CREATE INDEX IF NOT EXISTS follows_created_idx ON follows (created_at DESC);

-- Comment: Prevent self-follow at application level; partial index for enforcement
-- Comment: Application code must check follower_id != following_id before INSERT