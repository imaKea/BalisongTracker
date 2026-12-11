-- RLS policies for new community/social tables

ALTER TABLE follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE mutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE earned_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE helpful_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_contributions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Follows are publicly readable" ON follows;
DROP POLICY IF EXISTS "Users can follow others" ON follows;
DROP POLICY IF EXISTS "Users can unfollow" ON follows;
DROP POLICY IF EXISTS "Users can view own blocks" ON blocks;
DROP POLICY IF EXISTS "Users can block others" ON blocks;
DROP POLICY IF EXISTS "Users can unblock" ON blocks;
DROP POLICY IF EXISTS "Users can view own mutes" ON mutes;
DROP POLICY IF EXISTS "Users can mute others" ON mutes;
DROP POLICY IF EXISTS "Users can unmute" ON mutes;
DROP POLICY IF EXISTS "Public posts readable" ON community_posts;
DROP POLICY IF EXISTS "Users can create own posts" ON community_posts;
DROP POLICY IF EXISTS "Users can update own posts" ON community_posts;
DROP POLICY IF EXISTS "Users can delete own posts" ON community_posts;
DROP POLICY IF EXISTS "Badges publicly readable" ON earned_badges;
DROP POLICY IF EXISTS "Mods/admins manage badges" ON earned_badges;
DROP POLICY IF EXISTS "Helpful votes readable" ON helpful_votes;
DROP POLICY IF EXISTS "Users can vote helpful" ON helpful_votes;
DROP POLICY IF EXISTS "Users can remove own helpful vote" ON helpful_votes;
DROP POLICY IF EXISTS "Published contributions readable" ON community_contributions;
DROP POLICY IF EXISTS "Users can create contributions" ON community_contributions;
DROP POLICY IF EXISTS "Users can update own contributions" ON community_contributions;
DROP POLICY IF EXISTS "Comments are readable if post is visible" ON comments;
DROP POLICY IF EXISTS "Authenticated users can create comments" ON comments;
DROP POLICY IF EXISTS "Authors can edit own comments" ON comments;
DROP POLICY IF EXISTS "Authors can delete own comments" ON comments;

-- FOLLOWS
CREATE POLICY "Follows are publicly readable" ON follows
  FOR SELECT USING (true);
CREATE POLICY "Users can follow others" ON follows
  FOR INSERT WITH CHECK (follower_id = auth.uid() AND follower_id <> following_id);
CREATE POLICY "Users can unfollow" ON follows
  FOR DELETE USING (follower_id = auth.uid());

-- BLOCKS (private to blocker)
CREATE POLICY "Users can view own blocks" ON blocks
  FOR SELECT USING (blocker_id = auth.uid() OR blocked_id = auth.uid());
CREATE POLICY "Users can block others" ON blocks
  FOR INSERT WITH CHECK (blocker_id = auth.uid() AND blocker_id <> blocked_id);
CREATE POLICY "Users can unblock" ON blocks
  FOR DELETE USING (blocker_id = auth.uid());

-- MUTES (private to muter)
CREATE POLICY "Users can view own mutes" ON mutes
  FOR SELECT USING (muter_id = auth.uid());
CREATE POLICY "Users can mute others" ON mutes
  FOR INSERT WITH CHECK (muter_id = auth.uid() AND muter_id <> muted_id);
CREATE POLICY "Users can unmute" ON mutes
  FOR DELETE USING (muter_id = auth.uid());

-- COMMUNITY POSTS
CREATE POLICY "Public posts readable" ON community_posts
  FOR SELECT USING (
    (status = 'published' AND deleted_at IS NULL AND visibility = 'public')
    OR author_id = auth.uid()
    OR is_mod_or_admin()
  );
CREATE POLICY "Users can create own posts" ON community_posts
  FOR INSERT WITH CHECK (author_id = auth.uid() AND is_active_user());
CREATE POLICY "Users can update own posts" ON community_posts
  FOR UPDATE USING (author_id = auth.uid() OR is_mod_or_admin());
CREATE POLICY "Users can delete own posts" ON community_posts
  FOR DELETE USING (author_id = auth.uid() OR is_mod_or_admin());

-- EARNED BADGES
CREATE POLICY "Badges publicly readable" ON earned_badges FOR SELECT USING (true);
CREATE POLICY "Mods/admins manage badges" ON earned_badges FOR ALL
  USING (is_mod_or_admin()) WITH CHECK (is_mod_or_admin());

-- HELPFUL VOTES
CREATE POLICY "Helpful votes readable" ON helpful_votes FOR SELECT USING (true);
CREATE POLICY "Users can vote helpful" ON helpful_votes FOR INSERT WITH CHECK (voter_id = auth.uid());
CREATE POLICY "Users can remove own helpful vote" ON helpful_votes FOR DELETE USING (voter_id = auth.uid());

-- COMMUNITY CONTRIBUTIONS
CREATE POLICY "Published contributions readable" ON community_contributions
  FOR SELECT USING ((status = 'published' AND deleted_at IS NULL) OR author_id = auth.uid() OR is_mod_or_admin());
CREATE POLICY "Users can create contributions" ON community_contributions
  FOR INSERT WITH CHECK (author_id = auth.uid() AND is_active_user());
CREATE POLICY "Users can update own contributions" ON community_contributions
  FOR UPDATE USING (author_id = auth.uid() OR is_mod_or_admin());
-- COMMENTS
CREATE POLICY "Comments are readable if post is visible" ON comments FOR SELECT USING (EXISTS (SELECT 1 FROM community_posts p WHERE p.id = comments.post_id AND p.status = 'published' AND p.deleted_at IS NULL) AND comments.status != 'deleted');
CREATE POLICY "Authenticated users can create comments" ON comments FOR INSERT WITH CHECK (author_id = auth.uid() AND is_active_user());
CREATE POLICY "Authors can edit own comments" ON comments FOR UPDATE USING (author_id = auth.uid() OR is_mod_or_admin());
CREATE POLICY "Authors can delete own comments" ON comments FOR DELETE USING (author_id = auth.uid() OR is_mod_or_admin());
