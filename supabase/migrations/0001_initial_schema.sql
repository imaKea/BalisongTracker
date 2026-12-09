-- BalisongTracker: Initial PostgreSQL Schema
-- Run via Supabase CLI or SQL Editor

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums
CREATE TYPE user_role AS ENUM ('user', 'moderator', 'admin');
CREATE TYPE trick_category_key AS ENUM ('basic', 'intermediate', 'advanced', 'tech');
CREATE TYPE content_status AS ENUM ('published', 'pending', 'rejected', 'hidden');
CREATE TYPE trick_progress_status AS ENUM ('want_to_learn', 'practicing', 'landed', 'mastered');
CREATE TYPE handle_type AS ENUM ('channel', 'sandwich');
CREATE TYPE pivot_type AS ENUM ('bushing', 'washer', 'bearing', 'other');
CREATE TYPE collection_list_type AS ENUM ('using', 'collection', 'wishlist', 'want_to_trade');
CREATE TYPE listing_type AS ENUM ('sell', 'buy', 'trade');
CREATE TYPE listing_condition AS ENUM ('new', 'like_new', 'used', 'for_parts');
CREATE TYPE shipping_option AS ENUM ('local_only', 'domestic', 'international');
CREATE TYPE listing_status AS ENUM ('active', 'pending', 'sold', 'expired', 'hidden');
CREATE TYPE report_status AS ENUM ('new', 'in_progress', 'resolved');
CREATE TYPE report_target_type AS ENUM ('listing', 'review', 'profile', 'trick');

-- Profiles (linked 1:1 to auth.users)
CREATE TABLE profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  country_code char(2),
  preferred_language text NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'vi')),
  role user_role NOT NULL DEFAULT 'user',
  is_18_plus boolean NOT NULL DEFAULT false,
  accepted_terms_at timestamptz,
  is_verified boolean NOT NULL DEFAULT false,
  is_suspended boolean NOT NULL DEFAULT false,
  suspended_until timestamptz,
  is_banned boolean NOT NULL DEFAULT false,
  ban_reason text,
  show_collection boolean NOT NULL DEFAULT true,
  show_trick_progress boolean NOT NULL DEFAULT true,
  bio text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX profiles_display_name_lower_idx
  ON profiles (lower(display_name))
  WHERE deleted_at IS NULL AND display_name IS NOT NULL;
CREATE INDEX profiles_role_idx ON profiles (role);
CREATE INDEX profiles_country_idx ON profiles (country_code);

-- Server-only Email OTP codes (accessed via service_role only)
CREATE TABLE otp_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 5,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX otp_codes_email_created_idx ON otp_codes (lower(email), created_at DESC);

-- Server-only Rate Limits (accessed via service_role only)
CREATE TABLE rate_limits (
  key text PRIMARY KEY,
  count int NOT NULL DEFAULT 1,
  window_start timestamptz NOT NULL DEFAULT now()
);

-- Brands
CREATE TABLE brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  logo_url text,
  website_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- Balisong Catalog
CREATE TABLE balisongs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id uuid NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  handle_type handle_type NOT NULL DEFAULT 'channel',
  pivot_type pivot_type,
  materials text,
  approx_price numeric(12, 2),
  currency text NOT NULL DEFAULT 'USD',
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  description_en text,
  description_vi text,
  official_store_url text,
  source_credit_text text,
  source_credit_url text,
  is_clone boolean NOT NULL DEFAULT false,
  clone_of_id uuid REFERENCES balisongs(id) ON DELETE SET NULL,
  clone_of_text text,
  is_placeholder boolean NOT NULL DEFAULT false,
  status content_status NOT NULL DEFAULT 'published',
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX balisongs_brand_idx ON balisongs (brand_id);
CREATE INDEX balisongs_status_idx ON balisongs (status) WHERE deleted_at IS NULL;
CREATE INDEX balisongs_is_clone_idx ON balisongs (is_clone);

CREATE TABLE balisong_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  balisong_id uuid NOT NULL REFERENCES balisongs(id) ON DELETE CASCADE,
  url text NOT NULL,
  storage_path text,
  is_primary boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX balisong_images_balisong_idx ON balisong_images (balisong_id, sort_order);

-- Trick Categories (editable definitions)
CREATE TABLE trick_categories (
  key trick_category_key PRIMARY KEY,
  name_en text NOT NULL,
  name_vi text NOT NULL,
  description_en text NOT NULL DEFAULT '',
  description_vi text NOT NULL DEFAULT '',
  sort_order int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Tricks
CREATE TABLE tricks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_vi text NOT NULL,
  category trick_category_key NOT NULL REFERENCES trick_categories(key) ON DELETE RESTRICT,
  description_en text NOT NULL DEFAULT '',
  description_vi text NOT NULL DEFAULT '',
  youtube_url text,
  video_credit_name text,
  video_credit_url text,
  sort_order int NOT NULL DEFAULT 0,
  status content_status NOT NULL DEFAULT 'published',
  rejection_reason text,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX tricks_category_sort_idx ON tricks (category, sort_order) WHERE deleted_at IS NULL;
CREATE INDEX tricks_status_idx ON tricks (status) WHERE deleted_at IS NULL;

CREATE TABLE trick_prerequisites (
  trick_id uuid NOT NULL REFERENCES tricks(id) ON DELETE CASCADE,
  prerequisite_id uuid NOT NULL REFERENCES tricks(id) ON DELETE CASCADE,
  PRIMARY KEY (trick_id, prerequisite_id),
  CHECK (trick_id <> prerequisite_id)
);

CREATE TABLE trick_related (
  trick_id uuid NOT NULL REFERENCES tricks(id) ON DELETE CASCADE,
  related_id uuid NOT NULL REFERENCES tricks(id) ON DELETE CASCADE,
  PRIMARY KEY (trick_id, related_id),
  CHECK (trick_id <> related_id)
);

-- User Trick Progress
CREATE TABLE user_trick_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  trick_id uuid NOT NULL REFERENCES tricks(id) ON DELETE CASCADE,
  status trick_progress_status NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, trick_id)
);

CREATE INDEX user_trick_progress_user_idx ON user_trick_progress (user_id);

-- User Collection / Wishlist
CREATE TABLE user_collection (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  balisong_id uuid REFERENCES balisongs(id) ON DELETE CASCADE,
  custom_name text,
  list_type collection_list_type NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (balisong_id IS NOT NULL OR custom_name IS NOT NULL)
);

CREATE INDEX user_collection_user_idx ON user_collection (user_id, list_type);
CREATE INDEX user_collection_balisong_idx ON user_collection (balisong_id, list_type);

-- Marketplace Listings
CREATE TABLE listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  type listing_type NOT NULL,
  balisong_id uuid REFERENCES balisongs(id) ON DELETE SET NULL,
  custom_item_name text,
  condition listing_condition NOT NULL,
  is_clone boolean NOT NULL DEFAULT false,
  price numeric(12, 2),
  currency text DEFAULT 'USD',
  description text NOT NULL,
  country_code char(2) NOT NULL,
  shipping_option shipping_option NOT NULL DEFAULT 'domestic',
  contact_method text NOT NULL,
  contact_value text NOT NULL,
  status listing_status NOT NULL DEFAULT 'active',
  buyer_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  buyer_confirmed boolean NOT NULL DEFAULT false,
  sold_at timestamptz,
  expires_at timestamptz NOT NULL,
  flagged_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX listings_status_created_idx ON listings (status, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX listings_seller_idx ON listings (seller_id);
CREATE INDEX listings_country_idx ON listings (country_code);
CREATE INDEX listings_balisong_idx ON listings (balisong_id);

CREATE TABLE listing_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  url text NOT NULL,
  storage_path text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX listing_images_listing_idx ON listing_images (listing_id, sort_order);

-- Seller / Transaction Reviews
CREATE TABLE reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  reviewer_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  reviewee_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  rating int NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text NOT NULL,
  reply text,
  replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE (listing_id, reviewer_id)
);

CREATE INDEX reviews_reviewee_idx ON reviews (reviewee_id) WHERE deleted_at IS NULL;

-- Content Reports
CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  target_type report_target_type NOT NULL,
  target_id uuid NOT NULL,
  reason text NOT NULL,
  details text,
  status report_status NOT NULL DEFAULT 'new',
  assignee_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  internal_notes text,
  resolution_action text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX reports_status_idx ON reports (status, created_at DESC);

-- Notifications
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type text NOT NULL,
  title_en text NOT NULL,
  title_vi text NOT NULL,
  body_en text,
  body_vi text,
  link_url text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_unread_idx ON notifications (user_id, created_at DESC) WHERE read_at IS NULL;

-- Blocked Keywords
CREATE TABLE blocked_keywords (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  keyword text NOT NULL UNIQUE,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Site Settings
CREATE TABLE site_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Static Pages (Guide + Legal & Trust Pages)
CREATE TABLE static_pages (
  slug text PRIMARY KEY,
  title_en text NOT NULL,
  title_vi text NOT NULL,
  content_en text NOT NULL,
  content_vi text NOT NULL,
  updated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Audit Logs (Admin-only, read-only)
CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_table text NOT NULL,
  target_id text,
  before_data jsonb,
  after_data jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_created_idx ON audit_logs (created_at DESC);
CREATE INDEX audit_logs_actor_idx ON audit_logs (actor_id);
