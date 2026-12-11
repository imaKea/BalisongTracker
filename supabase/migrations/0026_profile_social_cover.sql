-- Profile social links + cover image

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS social_links jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS cover_url text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS show_social_links boolean NOT NULL DEFAULT true;

-- Keep only array of {label, url}
CREATE OR REPLACE FUNCTION validate_profile_social_links()
RETURNS trigger AS $$
BEGIN
  IF jsonb_typeof(NEW.social_links) <> 'array' THEN
    NEW.social_links := '[]'::jsonb;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS profiles_social_links_validate ON profiles;
CREATE TRIGGER profiles_social_links_validate BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION validate_profile_social_links();
