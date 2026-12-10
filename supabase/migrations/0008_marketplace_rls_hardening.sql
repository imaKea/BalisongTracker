-- Marketplace/review RLS hardening (P0 audit fixes)
-- Tightens direct-client bypass risks while preserving existing app flows.

-- =========================
-- LISTINGS
-- =========================
DROP POLICY IF EXISTS "Active users can create own listings" ON listings;
DROP POLICY IF EXISTS "Sellers can update own listings" ON listings;

-- Basic DB safety net (API still enforces configurable delay/blocked keywords).
CREATE POLICY "Active users can create own listings"
  ON listings FOR INSERT
  WITH CHECK (
    seller_id = auth.uid()
    AND is_active_user()
    AND status IN ('active', 'pending')
    AND expires_at > now()
    AND (
      type = 'buy'
      OR EXISTS (
        SELECT 1 FROM profiles p
        WHERE p.id = auth.uid()
          AND p.created_at <= now() - interval '3 days'
      )
    )
  );

-- Sellers may update only their own non-deleted rows.
-- Prevents seller_id reassignment and limits status values.
-- Buyer confirmation is performed by buyer via admin/service endpoint.
CREATE POLICY "Sellers can update own listings"
  ON listings FOR UPDATE
  USING (seller_id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (
    seller_id = auth.uid()
    AND status IN ('active', 'pending', 'sold', 'hidden', 'expired')
  );

-- =========================
-- REVIEWS
-- =========================
DROP POLICY IF EXISTS "Active users can create reviews" ON reviews;
DROP POLICY IF EXISTS "Reviewees can reply once or mods can manage reviews" ON reviews;

-- Review is allowed only for a confirmed sold transaction, by buyer or seller.
CREATE POLICY "Participants can create confirmed-sale reviews"
  ON reviews FOR INSERT
  WITH CHECK (
    reviewer_id = auth.uid()
    AND is_active_user()
    AND EXISTS (
      SELECT 1
      FROM listings l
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

-- Reviewee may reply once; mods/admins may moderate.
CREATE POLICY "Reviewees can reply once or mods can manage reviews"
  ON reviews FOR UPDATE
  USING ((reviewee_id = auth.uid() AND reply IS NULL) OR is_mod_or_admin())
  WITH CHECK ((reviewee_id = auth.uid() AND reply IS NULL) OR is_mod_or_admin());
