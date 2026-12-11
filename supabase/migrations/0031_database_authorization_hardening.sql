-- 0031: Database-level authorization hardening (REVIEW.md issues 1, 2, 6, 9 + audit)
--
-- Principle: business rules must hold even when a client bypasses the Next.js
-- route handlers and calls PostgREST directly with the public anon key and a
-- normal user JWT. Permissive policies are OR-ed, so every superseded policy
-- is DROP-ed before its replacement is created. Column-level invariants that
-- RLS cannot express (OLD vs NEW comparison) are enforced by triggers.
-- service_role (server-side admin client) bypasses every guard so legitimate
-- server flows (onboarding, account deletion, moderation actions performed
-- through route handlers that already authorized the actor) keep working.

-- ============================================================================
-- notifications: owner-only DELETE (REVIEW #1) + actor_id column used by
-- lib/notifications.ts / marketplace action route (inserts previously failed
-- silently because the column did not exist).
-- ============================================================================

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS notifications_actor_idx
  ON public.notifications (actor_id) WHERE actor_id IS NOT NULL;

DROP POLICY IF EXISTS "Users delete own notifications" ON public.notifications;
CREATE POLICY "Users delete own notifications"
  ON public.notifications FOR DELETE
  USING (user_id = auth.uid());

-- Owners may only flip read_at on their own notifications; all other columns
-- are immutable for non-service, non-moderator callers.
CREATE OR REPLACE FUNCTION public.guard_notification_fields()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.is_mod_or_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.type IS DISTINCT FROM OLD.type
     OR NEW.title_en IS DISTINCT FROM OLD.title_en
     OR NEW.title_vi IS DISTINCT FROM OLD.title_vi
     OR NEW.body_en IS DISTINCT FROM OLD.body_en
     OR NEW.body_vi IS DISTINCT FROM OLD.body_vi
     OR NEW.link_url IS DISTINCT FROM OLD.link_url
     OR NEW.actor_id IS DISTINCT FROM OLD.actor_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Only read_at may be changed on a notification';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_notification_fields ON public.notifications;
CREATE TRIGGER enforce_notification_fields
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.guard_notification_fields();

-- ============================================================================
-- reviews: INSERT must match canLeaveReview() (REVIEW #2).
-- canLeaveReview: listing.status='sold' AND buyer_id NOT NULL AND
-- buyer_confirmed AND reviewer is seller or buyer. The policy additionally
-- requires the listing to be non-deleted, the reviewer to be the other party
-- to the reviewee, and an active (non-banned/suspended/deleted) reviewer.
-- ============================================================================

DROP POLICY IF EXISTS "Participants can create confirmed-sale reviews" ON public.reviews;
CREATE POLICY "Participants can create confirmed-sale reviews"
  ON public.reviews FOR INSERT
  WITH CHECK (
    reviewer_id = auth.uid()
    AND is_active_user()
    AND EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = listing_id
        AND l.deleted_at IS NULL
        AND l.status = 'sold'
        AND l.buyer_id IS NOT NULL
        AND l.buyer_confirmed = true
        AND (l.seller_id = auth.uid() OR l.buyer_id = auth.uid())
        AND reviewee_id IS NOT NULL
        AND reviewee_id <> auth.uid()
        AND (
          (auth.uid() = l.seller_id AND reviewee_id = l.buyer_id)
          OR (auth.uid() = l.buyer_id AND reviewee_id = l.seller_id)
        )
    )
  );

-- UPDATE: the previous WITH CHECK demanded `reply IS NULL` on the NEW row,
-- which made replying impossible (setting a reply always violated it).
-- Relax WITH CHECK to identity-only and enforce "only reply/replied_at may
-- change" with a trigger instead, so the reviewee cannot rewrite rating,
-- comment, parties or timestamps via direct REST calls.
DROP POLICY IF EXISTS "Reviewees can reply once or mods can manage reviews" ON public.reviews;
CREATE POLICY "Reviewees can reply once or mods can manage reviews"
  ON public.reviews FOR UPDATE
  USING ((reviewee_id = auth.uid() AND reply IS NULL) OR is_mod_or_admin())
  WITH CHECK (reviewee_id = auth.uid() OR is_mod_or_admin());

CREATE OR REPLACE FUNCTION public.guard_review_fields()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.is_mod_or_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.reply IS NOT NULL OR NEW.replied_at IS NOT NULL OR NEW.deleted_at IS NOT NULL THEN
      RAISE EXCEPTION 'A new review cannot preset reply or deletion state';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.listing_id IS DISTINCT FROM OLD.listing_id
     OR NEW.reviewer_id IS DISTINCT FROM OLD.reviewer_id
     OR NEW.reviewee_id IS DISTINCT FROM OLD.reviewee_id
     OR NEW.rating IS DISTINCT FROM OLD.rating
     OR NEW.comment IS DISTINCT FROM OLD.comment
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
    RAISE EXCEPTION 'Only reply and replied_at may be changed on a review';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_review_fields ON public.reviews;
CREATE TRIGGER enforce_review_fields
  BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.guard_review_fields();

-- ============================================================================
-- profiles: is_18_plus / accepted_terms_at / deleted_at may only be changed
-- by admins or service_role (REVIEW #6). The onboarding route and account
-- deletion write via the service_role admin client, so they are unaffected.
-- A column REVOKE alone is not used: the trigger produces an explicit error
-- and also covers moderator JWTs, which a blanket REVOKE from
-- `authenticated` could not distinguish.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_profile_privileged_fields()
RETURNS trigger AS $$
BEGIN
  IF NOT public.is_admin() AND current_setting('role', true) <> 'service_role' THEN
    -- Onboarding/legal columns: admin or service_role only, moderators included.
    IF NEW.is_18_plus IS DISTINCT FROM OLD.is_18_plus
       OR NEW.accepted_terms_at IS DISTINCT FROM OLD.accepted_terms_at
       OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
      RAISE EXCEPTION 'Unauthorized modification of privileged profile fields';
    END IF;
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
       OR NEW.is_banned IS DISTINCT FROM OLD.is_banned
       OR NEW.ban_reason IS DISTINCT FROM OLD.ban_reason
       OR NEW.is_suspended IS DISTINCT FROM OLD.is_suspended
       OR NEW.suspended_until IS DISTINCT FROM OLD.suspended_until THEN
      IF NOT public.is_mod_or_admin() THEN
        RAISE EXCEPTION 'Unauthorized modification of privileged profile fields';
      END IF;
      -- Moderators cannot change roles or permanent bans
      IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_banned IS DISTINCT FROM OLD.is_banned THEN
        RAISE EXCEPTION 'Only admins can change roles or permanent bans';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- community_posts: authors cannot set moderation state (REVIEW #9).
-- INSERT: status must be published/draft, row must not be born deleted.
-- UPDATE: author_id/created_at/deleted_at immutable for authors; status may
-- move between published and draft, but an author can neither hide a post
-- (moderation action, done server-side) nor unhide a moderator-hidden post.
-- Editing other fields of a hidden own post while keeping status unchanged
-- is allowed. image_path, when set, must live under the author's folder.
-- ============================================================================

DROP POLICY IF EXISTS "Users can create own posts" ON public.community_posts;
CREATE POLICY "Users can create own posts"
  ON public.community_posts FOR INSERT
  WITH CHECK (
    author_id = auth.uid()
    AND is_active_user()
    AND status IN ('published', 'draft')
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS "Users can update own posts" ON public.community_posts;
CREATE POLICY "Users can update own posts"
  ON public.community_posts FOR UPDATE
  USING (author_id = auth.uid() OR is_mod_or_admin())
  WITH CHECK (author_id = auth.uid() OR is_mod_or_admin());

CREATE OR REPLACE FUNCTION public.guard_community_post_fields()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.is_mod_or_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('published', 'draft') OR NEW.deleted_at IS NOT NULL THEN
      RAISE EXCEPTION 'Users cannot create posts in moderation or deleted state';
    END IF;
  ELSE
    IF NEW.author_id IS DISTINCT FROM OLD.author_id
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
       OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
      RAISE EXCEPTION 'Post ownership and deletion state are immutable';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status
       AND NEW.status NOT IN ('published', 'draft') THEN
      RAISE EXCEPTION 'Users cannot change post status to a moderation state';
    END IF;
    IF OLD.status = 'hidden' AND NEW.status <> 'hidden' THEN
      RAISE EXCEPTION 'Only moderators can unhide a post';
    END IF;
  END IF;
  IF NEW.image_path IS NOT NULL
     AND split_part(NEW.image_path, '/', 1) <> NEW.author_id::text THEN
    RAISE EXCEPTION 'Post images must be stored under the author folder';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_community_post_fields ON public.community_posts;
CREATE TRIGGER enforce_community_post_fields
  BEFORE INSERT OR UPDATE ON public.community_posts
  FOR EACH ROW EXECUTE FUNCTION public.guard_community_post_fields();

-- ============================================================================
-- listings: buyer/sale state is written by the server after validating the
-- actor (see marketplace/[id]/action route, which now uses service_role).
-- Without this guard a seller could set buyer_id + buyer_confirmed + status
-- ='sold' via direct REST and then satisfy the review INSERT policy with a
-- completely fabricated transaction.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_listing_fields()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.is_mod_or_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.buyer_id IS NOT NULL
       OR NEW.buyer_confirmed
       OR NEW.sold_at IS NOT NULL
       OR NEW.flagged_reason IS NOT NULL
       OR NEW.deleted_at IS NOT NULL THEN
      RAISE EXCEPTION 'Buyer and sale state are assigned by the server';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.seller_id IS DISTINCT FROM OLD.seller_id
     OR NEW.buyer_id IS DISTINCT FROM OLD.buyer_id
     OR NEW.buyer_confirmed IS DISTINCT FROM OLD.buyer_confirmed
     OR NEW.sold_at IS DISTINCT FROM OLD.sold_at
     OR NEW.flagged_reason IS DISTINCT FROM OLD.flagged_reason
     OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Buyer and sale state are assigned by the server';
  END IF;
  IF NEW.status = 'sold' AND NOT OLD.buyer_confirmed THEN
    RAISE EXCEPTION 'A listing can only become sold after buyer confirmation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_listing_fields ON public.listings;
CREATE TRIGGER enforce_listing_fields
  BEFORE INSERT OR UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.guard_listing_fields();

-- ============================================================================
-- comments: may only be created on published posts (0017 dropped the post
-- visibility check that 0016 had), and post/author/thread are immutable.
-- ============================================================================

DROP POLICY IF EXISTS "Authenticated users can create comments" ON public.comments;
CREATE POLICY "Authenticated users can create comments"
  ON public.comments FOR INSERT
  WITH CHECK (
    author_id = auth.uid()
    AND is_active_user()
    AND EXISTS (
      SELECT 1 FROM public.community_posts p
      WHERE p.id = post_id
        AND p.status = 'published'
        AND p.deleted_at IS NULL
    )
  );

CREATE OR REPLACE FUNCTION public.guard_comment_fields()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.is_mod_or_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'published' OR NEW.deleted_at IS NOT NULL THEN
      RAISE EXCEPTION 'New comments must start published and not deleted';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.post_id IS DISTINCT FROM OLD.post_id
     OR NEW.author_id IS DISTINCT FROM OLD.author_id
     OR NEW.parent_id IS DISTINCT FROM OLD.parent_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
    RAISE EXCEPTION 'Comment post, author and thread are immutable';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN ('published', 'edited') THEN
    RAISE EXCEPTION 'Invalid comment status transition';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_comment_fields ON public.comments;
CREATE TRIGGER enforce_comment_fields
  BEFORE INSERT OR UPDATE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.guard_comment_fields();

-- ============================================================================
-- reports / appeals / account_requests: regular users may only create rows
-- in their initial pending state; resolution fields are server-written.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_report_insert_state()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.is_mod_or_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM 'new'
     OR NEW.assignee_id IS NOT NULL
     OR NEW.internal_notes IS NOT NULL
     OR NEW.resolution_action IS NOT NULL
     OR NEW.resolved_at IS NOT NULL THEN
    RAISE EXCEPTION 'Reports must start in the new state';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_report_insert_state ON public.reports;
CREATE TRIGGER enforce_report_insert_state
  BEFORE INSERT ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.guard_report_insert_state();

CREATE OR REPLACE FUNCTION public.guard_appeal_insert_state()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.is_mod_or_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM 'pending'
     OR NEW.moderator_response IS NOT NULL
     OR NEW.resolution IS NOT NULL
     OR NEW.resolved_at IS NOT NULL THEN
    RAISE EXCEPTION 'Appeals must start in the pending state';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_appeal_insert_state ON public.appeals;
CREATE TRIGGER enforce_appeal_insert_state
  BEFORE INSERT ON public.appeals
  FOR EACH ROW EXECUTE FUNCTION public.guard_appeal_insert_state();

CREATE OR REPLACE FUNCTION public.guard_account_request_insert_state()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM 'pending'
     OR NEW.download_path IS NOT NULL
     OR NEW.error IS NOT NULL
     OR NEW.completed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Account requests must start in the pending state';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_account_request_insert_state ON public.account_requests;
CREATE TRIGGER enforce_account_request_insert_state
  BEFORE INSERT ON public.account_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_account_request_insert_state();

-- ============================================================================
-- community_contributions / balisong_ratings / trick_comments: counters and
-- thread targets are not author-writable.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_contribution_fields()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.is_mod_or_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'hidden' OR NEW.deleted_at IS NOT NULL OR NEW.helpful_count <> 0 THEN
      RAISE EXCEPTION 'Contributions cannot start hidden, deleted, or with votes';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.author_id IS DISTINCT FROM OLD.author_id
     OR NEW.helpful_count IS DISTINCT FROM OLD.helpful_count
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
    RAISE EXCEPTION 'Contribution author, vote count and deletion state are immutable';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN ('published', 'draft') THEN
    RAISE EXCEPTION 'Users cannot change contribution status to a moderation state';
  END IF;
  IF OLD.status = 'hidden' AND NEW.status <> 'hidden' THEN
    RAISE EXCEPTION 'Only moderators can unhide a contribution';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_contribution_fields ON public.community_contributions;
CREATE TRIGGER enforce_contribution_fields
  BEFORE INSERT OR UPDATE ON public.community_contributions
  FOR EACH ROW EXECUTE FUNCTION public.guard_contribution_fields();

CREATE OR REPLACE FUNCTION public.guard_rating_fields()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF NEW.balisong_id IS DISTINCT FROM OLD.balisong_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Rating target and author are immutable';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_rating_fields ON public.balisong_ratings;
CREATE TRIGGER enforce_rating_fields
  BEFORE UPDATE ON public.balisong_ratings
  FOR EACH ROW EXECUTE FUNCTION public.guard_rating_fields();

CREATE OR REPLACE FUNCTION public.guard_trick_comment_fields()
RETURNS trigger AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.is_mod_or_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.trick_id IS DISTINCT FROM OLD.trick_id
     OR NEW.author_id IS DISTINCT FROM OLD.author_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Trick comment target and author are immutable';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_trick_comment_fields ON public.trick_comments;
CREATE TRIGGER enforce_trick_comment_fields
  BEFORE UPDATE ON public.trick_comments
  FOR EACH ROW EXECUTE FUNCTION public.guard_trick_comment_fields();
