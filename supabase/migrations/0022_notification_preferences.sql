-- Notification preferences

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  new_follower boolean NOT NULL DEFAULT true,
  post_reaction boolean NOT NULL DEFAULT true,
  new_comment boolean NOT NULL DEFAULT true,
  comment_reply boolean NOT NULL DEFAULT true,
  mention boolean NOT NULL DEFAULT true,
  helpful_contribution boolean NOT NULL DEFAULT true,
  badge_earned boolean NOT NULL DEFAULT true,
  community_announcement boolean NOT NULL DEFAULT true,
  account_security boolean NOT NULL DEFAULT true,
  moderation_update boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own notification preferences" ON notification_preferences;
CREATE POLICY "Users manage own notification preferences" ON notification_preferences
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE notification_preferences TO authenticated;
