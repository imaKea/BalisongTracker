-- BalisongTracker: Mute relationships
-- Run via Supabase CLI or SQL Editor

CREATE TABLE IF NOT EXISTS mutes (
  muter_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  muted_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (muter_id, muted_id)
);

CREATE INDEX IF NOT EXISTS mutes_muter_idx ON mutes (muter_id);
CREATE INDEX IF NOT EXISTS mutes_muted_idx ON mutes (muted_id);

-- Comment: Prevent self-mute at application level
-- Comment: Application code must check muter_id != muted_id before INSERT