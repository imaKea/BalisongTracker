-- BalisongTracker: Split handle construction from pivot/hardware type
-- handle_type: only 'channel' and 'sandwich'
-- pivot_type: 'bushing', 'washer', 'bearing', 'other'

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'pivot_type') THEN
    CREATE TYPE pivot_type AS ENUM ('bushing', 'washer', 'bearing', 'other');
  END IF;
END $$;

ALTER TABLE balisongs
  ADD COLUMN IF NOT EXISTS pivot_type pivot_type;

-- Preserve legacy hardware values before narrowing handle_type.
UPDATE balisongs
SET pivot_type = handle_type::text::pivot_type
WHERE pivot_type IS NULL
  AND handle_type::text IN ('bushing', 'washer', 'bearing', 'other');

-- Rebuild the enum only if legacy labels are still present.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'handle_type'
      AND e.enumlabel NOT IN ('channel', 'sandwich')
  ) THEN
    ALTER TYPE handle_type RENAME TO handle_type_old;
    CREATE TYPE handle_type AS ENUM ('channel', 'sandwich');

    ALTER TABLE balisongs ALTER COLUMN handle_type DROP DEFAULT;
    UPDATE balisongs
      SET handle_type = 'channel'
      WHERE handle_type::text NOT IN ('channel', 'sandwich');
    ALTER TABLE balisongs
      ALTER COLUMN handle_type TYPE handle_type
      USING handle_type::text::handle_type;
    ALTER TABLE balisongs ALTER COLUMN handle_type SET DEFAULT 'channel';

    DROP TYPE handle_type_old;
  END IF;
END $$;
