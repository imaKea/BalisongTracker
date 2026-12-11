-- BalisongTracker: Add username field to profiles
-- Run via Supabase CLI or SQL Editor

-- Add username column to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS username text UNIQUE;

-- Update the unique index to include username
DROP INDEX IF EXISTS profiles_display_name_lower_idx;

CREATE UNIQUE INDEX profiles_display_name_lower_idx
  ON profiles (lower(display_name))
  WHERE deleted_at IS NULL AND display_name IS NOT NULL;

CREATE UNIQUE INDEX profiles_username_lower_idx
  ON profiles (lower(username))
  WHERE deleted_at IS NULL AND username IS NOT NULL;

-- Comment: Username is optional but must be unique when provided
-- Comment: Application code handles username generation and validation