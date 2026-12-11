-- 0033: Force image uploads through the validating server routes (REVIEW #9)
--
-- Storage bucket policies previously let any authenticated user upload
-- directly to the public buckets, bypassing the magic-byte validation in
-- the Next.js routes (a file declared image/png but containing HTML would
-- be stored and served from a public bucket). No client component uploads
-- directly anymore — marketplace, avatar and community uploads all go
-- through server routes using the service_role client — so direct INSERT /
-- UPDATE policies for regular users are removed. service_role bypasses
-- storage RLS, so the server routes keep working.
--
-- Kept intentionally:
--   * public SELECT on public buckets (images must render),
--   * DELETE of one's own objects (harmless, owner-scoped),
--   * moderator management of the `balisongs` catalog bucket (trusted role;
--     admin routes validate uploads there too).

-- post-images
DROP POLICY IF EXISTS "Users upload own post images" ON storage.objects;

-- avatars
DROP POLICY IF EXISTS "Users upload own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Users update own avatar" ON storage.objects;

-- listings
DROP POLICY IF EXISTS "Users upload own listing images" ON storage.objects;
