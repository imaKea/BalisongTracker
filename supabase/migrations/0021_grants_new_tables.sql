-- Grants for new community/social tables (fix "permission denied for table ...")

GRANT SELECT, INSERT, DELETE ON TABLE follows TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE blocks TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE mutes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE community_posts TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE comments TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE earned_badges TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE helpful_votes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE community_contributions TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE saved_posts TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE post_likes TO anon, authenticated;

-- badges table from 0015 (if used)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='badges') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE badges TO anon, authenticated';
  END IF;
END $$;
