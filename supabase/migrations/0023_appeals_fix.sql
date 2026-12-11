-- Appeals table (missing in deployed DB) + notification_preferences anon grant

CREATE TABLE IF NOT EXISTS appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reason text NOT NULL,
  evidence text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'rejected')),
  moderator_response text,
  resolution text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS appeals_user_id_idx ON appeals (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS appeals_status_idx ON appeals (status);

ALTER TABLE appeals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own appeals" ON appeals;
DROP POLICY IF EXISTS "Users create own appeals" ON appeals;
DROP POLICY IF EXISTS "Mods manage appeals" ON appeals;

CREATE POLICY "Users view own appeals" ON appeals FOR SELECT USING (user_id = auth.uid() OR is_mod_or_admin());
CREATE POLICY "Users create own appeals" ON appeals FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Mods manage appeals" ON appeals FOR UPDATE USING (is_mod_or_admin()) WITH CHECK (is_mod_or_admin());

GRANT SELECT, INSERT ON TABLE appeals TO authenticated;
GRANT SELECT ON TABLE notification_preferences TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE notification_preferences TO authenticated;
