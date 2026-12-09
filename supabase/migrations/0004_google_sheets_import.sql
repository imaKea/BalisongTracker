-- BalisongTracker: Google Sheets Trick Import (Admin)

CREATE TABLE IF NOT EXISTS import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type text NOT NULL CHECK (source_type IN ('google_sheet', 'file', 'paste', 'cli')),
  sheet_id text,
  tab_names text[] NOT NULL DEFAULT '{}',
  options jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_count int NOT NULL DEFAULT 0,
  updated_count int NOT NULL DEFAULT 0,
  skipped_count int NOT NULL DEFAULT 0,
  failed_count int NOT NULL DEFAULT 0,
  snapshots jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  reverted_at timestamptz
);

CREATE TABLE IF NOT EXISTS import_presets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sheet_id text NOT NULL,
  tab_name text NOT NULL,
  mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
  category_override text,
  updated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sheet_id, tab_name)
);

ALTER TABLE tricks
  ADD COLUMN IF NOT EXISTS external_id text,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS import_batch_id uuid REFERENCES import_batches(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS tricks_external_id_unique_idx
  ON tricks (external_id)
  WHERE external_id IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tricks_import_batch_idx
  ON tricks (import_batch_id)
  WHERE import_batch_id IS NOT NULL;

ALTER TABLE import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_presets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only admins manage import_batches"
  ON import_batches FOR ALL
  USING (is_admin())
  WITH CHECK (is_admin());

CREATE POLICY "Only admins manage import_presets"
  ON import_presets FOR ALL
  USING (is_admin())
  WITH CHECK (is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE import_batches, import_presets TO authenticated;
GRANT ALL ON TABLE import_batches, import_presets TO service_role;
