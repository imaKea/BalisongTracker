-- Account export / deletion request tracking

CREATE TABLE IF NOT EXISTS account_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('export', 'delete')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  download_path text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS account_requests_user_idx ON account_requests (user_id, created_at DESC);

ALTER TABLE account_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own requests" ON account_requests;
DROP POLICY IF EXISTS "Users create own requests" ON account_requests;

CREATE POLICY "Users view own requests" ON account_requests FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users create own requests" ON account_requests FOR INSERT WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT ON TABLE account_requests TO authenticated;

-- Storage bucket for validated community post images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('post-images', 'post-images', true, 2097152, ARRAY['image/jpeg','image/png','image/webp','image/gif'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users upload own post images" ON storage.objects;
DROP POLICY IF EXISTS "Post images publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Users delete own post images" ON storage.objects;

CREATE POLICY "Users upload own post images" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'post-images' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Post images publicly readable" ON storage.objects FOR SELECT
  USING (bucket_id = 'post-images');
CREATE POLICY "Users delete own post images" ON storage.objects FOR DELETE
  USING (bucket_id = 'post-images' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Private bucket for expiring data exports
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('account-exports', 'account-exports', false, 5242880)
ON CONFLICT (id) DO NOTHING;
