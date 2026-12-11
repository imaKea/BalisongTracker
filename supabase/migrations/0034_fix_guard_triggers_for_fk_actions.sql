-- 0034: Guard triggers must not block FK referential actions (fix for 0031)
--
-- When GoTrue deletes an auth user, profiles are cascade-deleted and every
-- ON DELETE SET NULL column pointing at profiles (listings.buyer_id,
-- reviews.reviewer_id/reviewee_id, notifications.actor_id, ...) is nulled by
-- a referential action. Those internal UPDATEs fire the 0031 guard triggers
-- at trigger depth > 1, and because GoTrue connects directly (role
-- `postgres`, no JWT user) the guards raised P0001 and rolled back the
-- entire user deletion.
--
-- Referential actions are part of the schema's own deletion semantics, not
-- client writes, so guards now return early when:
--   * pg_trigger_depth() > 1  (invoked nested inside another trigger, which
--     is how FK SET NULL / CASCADE actions reach these tables), or
--   * the session role is a trusted direct-DB role (service_role via
--     PostgREST, or postgres/supabase_admin for GoTrue and operators).
-- REST attackers always arrive as role anon/authenticated at depth 1, so
-- every 0031 protection is unchanged for them.

CREATE OR REPLACE FUNCTION public.guard_notification_fields()
RETURNS trigger AS $$
BEGIN
  IF pg_trigger_depth() > 1
     OR current_setting('role', true) IN ('service_role', 'postgres', 'supabase_admin')
     OR public.is_mod_or_admin() THEN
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

CREATE OR REPLACE FUNCTION public.guard_review_fields()
RETURNS trigger AS $$
BEGIN
  IF pg_trigger_depth() > 1
     OR current_setting('role', true) IN ('service_role', 'postgres', 'supabase_admin')
     OR public.is_mod_or_admin() THEN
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

CREATE OR REPLACE FUNCTION public.guard_community_post_fields()
RETURNS trigger AS $$
BEGIN
  IF pg_trigger_depth() > 1
     OR current_setting('role', true) IN ('service_role', 'postgres', 'supabase_admin')
     OR public.is_mod_or_admin() THEN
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

CREATE OR REPLACE FUNCTION public.guard_listing_fields()
RETURNS trigger AS $$
BEGIN
  IF pg_trigger_depth() > 1
     OR current_setting('role', true) IN ('service_role', 'postgres', 'supabase_admin')
     OR public.is_mod_or_admin() THEN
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

CREATE OR REPLACE FUNCTION public.guard_comment_fields()
RETURNS trigger AS $$
BEGIN
  IF pg_trigger_depth() > 1
     OR current_setting('role', true) IN ('service_role', 'postgres', 'supabase_admin')
     OR public.is_mod_or_admin() THEN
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

CREATE OR REPLACE FUNCTION public.guard_contribution_fields()
RETURNS trigger AS $$
BEGIN
  IF pg_trigger_depth() > 1
     OR current_setting('role', true) IN ('service_role', 'postgres', 'supabase_admin')
     OR public.is_mod_or_admin() THEN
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

CREATE OR REPLACE FUNCTION public.guard_rating_fields()
RETURNS trigger AS $$
BEGIN
  IF pg_trigger_depth() > 1
     OR current_setting('role', true) IN ('service_role', 'postgres', 'supabase_admin') THEN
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

CREATE OR REPLACE FUNCTION public.guard_trick_comment_fields()
RETURNS trigger AS $$
BEGIN
  IF pg_trigger_depth() > 1
     OR current_setting('role', true) IN ('service_role', 'postgres', 'supabase_admin')
     OR public.is_mod_or_admin() THEN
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
