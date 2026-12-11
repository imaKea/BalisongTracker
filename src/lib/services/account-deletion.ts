import type { SupabaseClient } from "@supabase/supabase-js";

export interface DeleteAccountResult {
  /** Storage object paths that were removed (best-effort, per bucket). */
  storageRemoved: string[];
  /** Storage paths whose removal failed; they sit under the deleted user's
   *  own folder prefix and a retry re-attempts them. */
  storageFailures: string[];
}

const USER_BUCKETS = ["avatars", "post-images", "listings", "account-exports"] as const;
type UserBucket = (typeof USER_BUCKETS)[number];

async function listBucketRecursively(
  admin: SupabaseClient,
  bucket: string,
  prefix: string,
): Promise<string[]> {
  const files: string[] = [];
  const queue: string[] = [prefix];
  while (queue.length > 0) {
    const current = queue.pop()!;
    const { data, error } = await admin.storage
      .from(bucket)
      .list(current, { limit: 1000 });
    if (error) {
      console.error(`[ACCOUNT_DELETE] storage list failed (${bucket}/${current}):`, error.message);
      continue;
    }
    for (const entry of data ?? []) {
      const path = `${current}${entry.name}`;
      if (entry.id === null) {
        queue.push(`${path}/`);
      } else {
        files.push(path);
      }
    }
  }
  return files;
}

function storagePathFromPublicUrl(url: string | null, bucket: string): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length).split("?")[0]);
}

/**
 * Permanently deletes an account. Order matters for safe retries:
 *
 * 1. Anonymize the profile (service_role, allowed by the privileged-field
 *    trigger). If everything after this fails, the account is already
 *    soft-deleted and data-free, and the user can simply retry.
 * 2. Remove the user's Storage objects (idempotent; a retry re-lists and
 *    finds nothing or only the files that failed before).
 * 3. Delete the auth user LAST. profiles.id REFERENCES auth.users
 *    ON DELETE CASCADE, so this removes the profile together with all
 *    CASCADE children (posts, comments, listings where the user is the
 *    seller, collection, progress, follows/blocks/mutes, saved items,
 *    likes, preferences, appeals, account requests, balisong ratings,
 *    trick comments, notifications, earned badges). SET NULL children
 *    survive anonymized instead: marketplace reviews on other members'
 *    listings (reviewer_id/reviewee_id -> null), reports, audit-log
 *    actor attribution, created_by on catalog rows, and buyer_id on
 *    listings the user bought.
 *
 * Throws only when the final auth deletion fails, so the route can report
 * a retryable failure; storage failures are returned, not thrown.
 */
export async function deleteAccountData(
  admin: SupabaseClient,
  userId: string,
): Promise<DeleteAccountResult> {
  // ---- Collect storage paths (bucket list + DB references) ----------------
  const byBucket = new Map<UserBucket, Set<string>>();
  const addPath = (bucket: UserBucket, path: string | null | undefined) => {
    if (!path) return;
    if (!byBucket.has(bucket)) byBucket.set(bucket, new Set());
    byBucket.get(bucket)!.add(path);
  };

  for (const bucket of USER_BUCKETS) {
    for (const path of await listBucketRecursively(admin, bucket, `${userId}/`)) {
      addPath(bucket, path);
    }
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("avatar_url, cover_url")
    .eq("id", userId)
    .maybeSingle();
  addPath("avatars", storagePathFromPublicUrl(profile?.avatar_url ?? null, "avatars"));
  // Cover images are uploaded to the avatars bucket by the avatar route
  // conventions; attempt both likely buckets for a parsed path.
  for (const bucket of USER_BUCKETS) {
    addPath(bucket, storagePathFromPublicUrl(profile?.cover_url ?? null, bucket));
  }

  const { data: postImages } = await admin
    .from("community_posts")
    .select("image_path")
    .eq("author_id", userId)
    .not("image_path", "is", null);
  for (const row of postImages ?? []) addPath("post-images", row.image_path);

  const { data: listingImages } = await admin
    .from("listing_images")
    .select("storage_path, listings!inner(seller_id)")
    .eq("listings.seller_id", userId)
    .not("storage_path", "is", null);
  for (const row of listingImages ?? []) addPath("listings", row.storage_path);

  // ---- 1. Anonymize the profile -------------------------------------------
  const { error: anonymizeError } = await admin
    .from("profiles")
    .update({
      display_name: null,
      username: null,
      bio: null,
      avatar_url: null,
      cover_url: null,
      social_links: [],
      country_code: null,
      show_collection: false,
      show_trick_progress: false,
      show_bio: false,
      show_country: false,
      show_activity: false,
      show_followers: false,
      show_following: false,
      show_social_links: false,
      is_18_plus: false,
      accepted_terms_at: null,
      deleted_at: new Date().toISOString(),
    })
    .eq("id", userId);
  if (anonymizeError) {
    throw new Error(`profile anonymization failed: ${anonymizeError.message}`);
  }

  // ---- 2. Remove storage objects (best-effort per bucket) -----------------
  const storageRemoved: string[] = [];
  const storageFailures: string[] = [];
  for (const bucket of USER_BUCKETS) {
    const paths = [...(byBucket.get(bucket) ?? [])];
    if (paths.length === 0) continue;
    const { error } = await admin.storage.from(bucket).remove(paths);
    if (error) {
      console.error(`[ACCOUNT_DELETE] storage remove failed (${bucket}):`, error.message);
      storageFailures.push(...paths);
    } else {
      storageRemoved.push(...paths);
    }
  }

  // ---- 3. Delete the auth user (cascades to profile + CASCADE children) ---
  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    throw new Error(`auth user deletion failed: ${deleteError.message}`);
  }

  return { storageRemoved, storageFailures };
}
