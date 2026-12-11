-- BalisongTracker: Earned badges and reputation
-- Run via Supabase CLI or SQL Editor

CREATE TABLE IF NOT EXISTS badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  badge_type text NOT NULL CHECK (badge_type IN ('verification', 'contribution', 'helpfulness', 'conduct')),
  criteria_en text NOT NULL,
  criteria_vi text NOT NULL,
  earned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, badge_type)
);

CREATE INDEX IF NOT EXISTS badges_user_id_idx ON badges (user_id);
CREATE INDEX IF NOT EXISTS badges_type_idx ON badges (badge_type);

-- Earned contribution badges table
CREATE TABLE IF NOT EXISTS earned_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  badge_id uuid NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  earned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, badge_id)
);

CREATE INDEX IF NOT EXISTS earned_badges_user_id_idx ON earned_badges (user_id);
CREATE INDEX IF NOT EXISTS earned_badges_badge_id_idx ON earned_badges (badge_id);

-- Helpful contribution votes
CREATE TABLE IF NOT EXISTS helpful_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  contribution_id uuid NOT NULL,
  voter_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (voter_id, contribution_id)
);

CREATE INDEX IF NOT EXISTS helpful_votes_contribution_id_idx ON helpful_votes (contribution_id);
CREATE INDEX IF NOT EXISTS helpful_votes_voter_id_idx ON helpful_votes (voter_id);

-- Community contributions
CREATE TABLE IF NOT EXISTS community_contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  excerpt text,
  category text NOT NULL DEFAULT 'discussion',
  visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'followers', 'private')),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft', 'hidden')),
  helpful_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS community_contributions_author_id_idx ON community_contributions (author_id);
CREATE INDEX IF NOT EXISTS community_contributions_created_idx ON community_contributions (created_at DESC);
CREATE INDEX IF NOT EXISTS community_contributions_visibility_idx ON community_contributions (visibility);

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION update_community_contributions_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_community_contributions_updated_at BEFORE UPDATE ON community_contributions FOR EACH ROW EXECUTE FUNCTION update_community_contributions_updated_at();