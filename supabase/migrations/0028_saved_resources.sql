-- Saved educational resources (tricks/balisongs) + taxonomy

CREATE TABLE IF NOT EXISTS saved_resources (
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  resource_type text NOT NULL CHECK (resource_type IN ('trick','balisong')),
  resource_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, resource_type, resource_id)
);

CREATE INDEX IF NOT EXISTS saved_resources_user_idx ON saved_resources (user_id, created_at DESC);

ALTER TABLE saved_resources ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "saved_resources_select_own" ON saved_resources;
DROP POLICY IF EXISTS "saved_resources_insert_own" ON saved_resources;
DROP POLICY IF EXISTS "saved_resources_delete_own" ON saved_resources;

CREATE POLICY "saved_resources_select_own" ON saved_resources FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "saved_resources_insert_own" ON saved_resources FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "saved_resources_delete_own" ON saved_resources FOR DELETE USING (user_id = auth.uid());

GRANT SELECT, INSERT, DELETE ON TABLE saved_resources TO anon, authenticated;
