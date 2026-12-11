-- Balisong catalog ratings/reviews (separate from marketplace listing reviews)

CREATE TABLE IF NOT EXISTS balisong_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  balisong_id uuid NOT NULL REFERENCES balisongs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rating int NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (balisong_id, user_id)
);

CREATE INDEX IF NOT EXISTS balisong_ratings_item_idx ON balisong_ratings (balisong_id, created_at DESC);
CREATE INDEX IF NOT EXISTS balisong_ratings_user_idx ON balisong_ratings (user_id);

ALTER TABLE balisong_ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Balisong ratings public read" ON balisong_ratings;
DROP POLICY IF EXISTS "Users rate own" ON balisong_ratings;
DROP POLICY IF EXISTS "Users edit own rating" ON balisong_ratings;
DROP POLICY IF EXISTS "Users delete own rating" ON balisong_ratings;

CREATE POLICY "Balisong ratings public read" ON balisong_ratings FOR SELECT USING (true);
CREATE POLICY "Users rate own" ON balisong_ratings FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users edit own rating" ON balisong_ratings FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "Users delete own rating" ON balisong_ratings FOR DELETE USING (user_id = auth.uid());

GRANT SELECT ON TABLE balisong_ratings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE balisong_ratings TO authenticated;
