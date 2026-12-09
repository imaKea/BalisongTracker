export type UserRole = "user" | "moderator" | "admin";
export type TrickCategoryKey = "basic" | "intermediate" | "advanced" | "tech";
export type ContentStatus = "published" | "pending" | "rejected" | "hidden";
export type HandleType = "channel" | "sandwich";
export type PivotType = "bushing" | "washer" | "bearing" | "other";

export interface Profile {
  id: string;
  display_name: string | null;
  country_code: string | null;
  preferred_language: "en" | "vi";
  role: UserRole;
  is_18_plus: boolean;
  accepted_terms_at: string | null;
  is_verified: boolean;
  is_suspended: boolean;
  suspended_until: string | null;
  is_banned: boolean;
  ban_reason: string | null;
  show_collection: boolean;
  show_trick_progress: boolean;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface StaticPage {
  slug: string;
  title_en: string;
  title_vi: string;
  content_en: string;
  content_vi: string;
  updated_at: string;
}

export interface TrickSummary {
  id: string;
  slug: string;
  name_en: string;
  name_vi: string;
  category: TrickCategoryKey;
  created_at: string;
}

export interface BalisongSummary {
  id: string;
  slug: string;
  name: string;
  handle_type: HandleType;
  pivot_type?: PivotType | null;
  is_clone: boolean;
  is_placeholder: boolean;
  official_store_url: string | null;
  brand: {
    name: string;
    slug: string;
  } | null;
}
