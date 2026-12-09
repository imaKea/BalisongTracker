-- BalisongTracker: Triggers, Helper Functions, and Row Level Security (RLS)

-- ============================================================================
-- 1. UTILITY TRIGGERS & AUTH USER SYNC
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_brands_updated_at BEFORE UPDATE ON brands FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_balisongs_updated_at BEFORE UPDATE ON balisongs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_trick_categories_updated_at BEFORE UPDATE ON trick_categories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_tricks_updated_at BEFORE UPDATE ON tricks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_user_trick_progress_updated_at BEFORE UPDATE ON user_trick_progress FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_user_collection_updated_at BEFORE UPDATE ON user_collection FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_listings_updated_at BEFORE UPDATE ON listings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_reviews_updated_at BEFORE UPDATE ON reviews FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_reports_updated_at BEFORE UPDATE ON reports FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_site_settings_updated_at BEFORE UPDATE ON site_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_static_pages_updated_at BEFORE UPDATE ON static_pages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Auto-create profile row when a new auth.users record is created
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, preferred_language)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'preferred_language', ''), 'en')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================================
-- 2. ROLE CHECK HELPERS (SECURITY DEFINER to avoid RLS recursion)
-- ============================================================================

CREATE OR REPLACE FUNCTION current_user_role()
RETURNS user_role AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND deleted_at IS NULL;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean AS $$
  SELECT COALESCE(current_user_role() = 'admin', false);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_mod_or_admin()
RETURNS boolean AS $$
  SELECT COALESCE(current_user_role() IN ('moderator', 'admin'), false);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_active_user()
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND deleted_at IS NULL
      AND is_banned = false
      AND (is_suspended = false OR suspended_until IS NULL OR suspended_until < now())
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Prevent non-admins from escalating their own role or moderation flags
CREATE OR REPLACE FUNCTION guard_profile_privileged_fields()
RETURNS trigger AS $$
BEGIN
  IF NOT is_admin() AND current_setting('role', true) <> 'service_role' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
       OR NEW.is_banned IS DISTINCT FROM OLD.is_banned
       OR NEW.ban_reason IS DISTINCT FROM OLD.ban_reason
       OR NEW.is_suspended IS DISTINCT FROM OLD.is_suspended
       OR NEW.suspended_until IS DISTINCT FROM OLD.suspended_until THEN
      IF NOT is_mod_or_admin() THEN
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

CREATE TRIGGER enforce_profile_privileged_fields
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION guard_profile_privileged_fields();

-- ============================================================================
-- 3. ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE otp_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE balisongs ENABLE ROW LEVEL SECURITY;
ALTER TABLE balisong_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE trick_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE tricks ENABLE ROW LEVEL SECURITY;
ALTER TABLE trick_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE trick_related ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_trick_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_collection ENABLE ROW LEVEL SECURITY;
ALTER TABLE listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE listing_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocked_keywords ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE static_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 4. RLS POLICIES
-- ============================================================================

-- PROFILES
CREATE POLICY "Public profiles are viewable by everyone"
  ON profiles FOR SELECT
  USING ((deleted_at IS NULL AND is_banned = false) OR id = auth.uid() OR is_mod_or_admin());

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (id = auth.uid());

CREATE POLICY "Admins and mods can update profiles"
  ON profiles FOR UPDATE
  USING (is_mod_or_admin());

-- OTP_CODES & RATE_LIMITS: no public policies (service_role bypasses RLS)

-- BRANDS
CREATE POLICY "Brands are publicly readable"
  ON brands FOR SELECT
  USING (deleted_at IS NULL OR is_mod_or_admin());

CREATE POLICY "Admins and mods can manage brands"
  ON brands FOR ALL
  USING (is_mod_or_admin())
  WITH CHECK (is_mod_or_admin());

-- BALISONGS & IMAGES
CREATE POLICY "Published balisongs are publicly readable"
  ON balisongs FOR SELECT
  USING ((status = 'published' AND deleted_at IS NULL) OR is_mod_or_admin());

CREATE POLICY "Admins and mods can manage balisongs"
  ON balisongs FOR ALL
  USING (is_mod_or_admin())
  WITH CHECK (is_mod_or_admin());

CREATE POLICY "Balisong images are publicly readable"
  ON balisong_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM balisongs b
      WHERE b.id = balisong_id AND ((b.status = 'published' AND b.deleted_at IS NULL) OR is_mod_or_admin())
    )
  );

CREATE POLICY "Admins and mods can manage balisong images"
  ON balisong_images FOR ALL
  USING (is_mod_or_admin())
  WITH CHECK (is_mod_or_admin());

-- TRICK CATEGORIES
CREATE POLICY "Trick categories are publicly readable"
  ON trick_categories FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage trick categories"
  ON trick_categories FOR ALL
  USING (is_admin())
  WITH CHECK (is_admin());

-- TRICKS & RELATIONS
CREATE POLICY "Published tricks are publicly readable"
  ON tricks FOR SELECT
  USING ((status = 'published' AND deleted_at IS NULL) OR created_by = auth.uid() OR is_mod_or_admin());

CREATE POLICY "Authenticated active users can suggest tricks"
  ON tricks FOR INSERT
  WITH CHECK (is_active_user() AND status = 'pending' AND created_by = auth.uid());

CREATE POLICY "Admins and mods can manage tricks"
  ON tricks FOR ALL
  USING (is_mod_or_admin())
  WITH CHECK (is_mod_or_admin());

CREATE POLICY "Trick prerequisites are publicly readable"
  ON trick_prerequisites FOR SELECT USING (true);

CREATE POLICY "Admins and mods can manage trick prerequisites"
  ON trick_prerequisites FOR ALL
  USING (is_mod_or_admin())
  WITH CHECK (is_mod_or_admin());

CREATE POLICY "Trick related are publicly readable"
  ON trick_related FOR SELECT USING (true);

CREATE POLICY "Admins and mods can manage trick related"
  ON trick_related FOR ALL
  USING (is_mod_or_admin())
  WITH CHECK (is_mod_or_admin());

-- USER TRICK PROGRESS
CREATE POLICY "Trick progress readable by owner or if public"
  ON user_trick_progress FOR SELECT
  USING (
    user_id = auth.uid()
    OR is_mod_or_admin()
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = user_id AND p.show_trick_progress = true AND p.deleted_at IS NULL AND p.is_banned = false
    )
  );

CREATE POLICY "Users can manage own trick progress"
  ON user_trick_progress FOR ALL
  USING (user_id = auth.uid() AND is_active_user())
  WITH CHECK (user_id = auth.uid() AND is_active_user());

-- USER COLLECTION
CREATE POLICY "Collections readable by owner or if public"
  ON user_collection FOR SELECT
  USING (
    user_id = auth.uid()
    OR is_mod_or_admin()
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = user_id AND p.show_collection = true AND p.deleted_at IS NULL AND p.is_banned = false
    )
  );

CREATE POLICY "Users can manage own collection"
  ON user_collection FOR ALL
  USING (user_id = auth.uid() AND is_active_user())
  WITH CHECK (user_id = auth.uid() AND is_active_user());

-- LISTINGS & IMAGES
CREATE POLICY "Active and sold listings are publicly readable"
  ON listings FOR SELECT
  USING ((status IN ('active', 'sold') AND deleted_at IS NULL) OR seller_id = auth.uid() OR buyer_id = auth.uid() OR is_mod_or_admin());

CREATE POLICY "Active users can create own listings"
  ON listings FOR INSERT
  WITH CHECK (seller_id = auth.uid() AND is_active_user());

CREATE POLICY "Sellers can update own listings"
  ON listings FOR UPDATE
  USING (seller_id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (seller_id = auth.uid());

CREATE POLICY "Admins and mods can manage listings"
  ON listings FOR ALL
  USING (is_mod_or_admin())
  WITH CHECK (is_mod_or_admin());

CREATE POLICY "Listing images follow listing visibility"
  ON listing_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM listings l
      WHERE l.id = listing_id AND ((l.status IN ('active', 'sold') AND l.deleted_at IS NULL) OR l.seller_id = auth.uid() OR is_mod_or_admin())
    )
  );

CREATE POLICY "Sellers can manage own listing images"
  ON listing_images FOR ALL
  USING (
    EXISTS (SELECT 1 FROM listings l WHERE l.id = listing_id AND l.seller_id = auth.uid())
    OR is_mod_or_admin()
  );

-- REVIEWS
CREATE POLICY "Non-deleted reviews are publicly readable"
  ON reviews FOR SELECT
  USING (deleted_at IS NULL OR is_mod_or_admin());

CREATE POLICY "Active users can create reviews"
  ON reviews FOR INSERT
  WITH CHECK (reviewer_id = auth.uid() AND is_active_user());

CREATE POLICY "Reviewees can reply once or mods can manage reviews"
  ON reviews FOR UPDATE
  USING ((reviewee_id = auth.uid() AND reply IS NULL) OR is_mod_or_admin());

-- REPORTS
CREATE POLICY "Users can create reports"
  ON reports FOR INSERT
  WITH CHECK (reporter_id = auth.uid() AND is_active_user());

CREATE POLICY "Reporters see own reports; mods see all"
  ON reports FOR SELECT
  USING (reporter_id = auth.uid() OR is_mod_or_admin());

CREATE POLICY "Mods and admins can update reports"
  ON reports FOR UPDATE
  USING (is_mod_or_admin());

-- NOTIFICATIONS
CREATE POLICY "Users read own notifications"
  ON notifications FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users mark own notifications read"
  ON notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Mods and admins can create notifications"
  ON notifications FOR INSERT
  WITH CHECK (is_mod_or_admin());

-- BLOCKED KEYWORDS
CREATE POLICY "Mods and admins manage blocked keywords"
  ON blocked_keywords FOR ALL
  USING (is_mod_or_admin())
  WITH CHECK (is_mod_or_admin());

-- SITE SETTINGS & STATIC PAGES
CREATE POLICY "Site settings are publicly readable"
  ON site_settings FOR SELECT USING (true);

CREATE POLICY "Admins manage site settings"
  ON site_settings FOR ALL
  USING (is_admin())
  WITH CHECK (is_admin());

CREATE POLICY "Static pages are publicly readable"
  ON static_pages FOR SELECT USING (true);

CREATE POLICY "Admins manage static pages"
  ON static_pages FOR ALL
  USING (is_admin())
  WITH CHECK (is_admin());

-- AUDIT LOGS (Admin-only read)
CREATE POLICY "Only admins can view audit logs"
  ON audit_logs FOR SELECT
  USING (is_admin());

CREATE POLICY "Admins and mods can insert audit logs"
  ON audit_logs FOR INSERT
  WITH CHECK (is_mod_or_admin());
