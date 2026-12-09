-- BalisongTracker: Supabase Storage Buckets (Free-Tier 1 GB safe)

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('balisongs', 'balisongs', true, 1048576, ARRAY['image/webp', 'image/jpeg', 'image/png']),
  ('listings', 'listings', true, 1048576, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;

-- Public read for catalog & listing images
CREATE POLICY "Public read balisongs storage"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'balisongs');

CREATE POLICY "Public read listings storage"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'listings');

-- Admin/mod upload & delete for balisongs
CREATE POLICY "Admins and mods manage balisongs storage"
  ON storage.objects FOR ALL
  USING (bucket_id = 'balisongs' AND public.is_mod_or_admin())
  WITH CHECK (bucket_id = 'balisongs' AND public.is_mod_or_admin());

-- Authenticated active users can upload to their own folder in listings
CREATE POLICY "Users upload own listing images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'listings'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users delete own listing images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'listings'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_mod_or_admin()
    )
  );
