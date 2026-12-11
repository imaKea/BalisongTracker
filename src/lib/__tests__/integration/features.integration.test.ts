import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deleteAccountData } from "@/lib/services/account-deletion";

/**
 * Phase 2 integration tests against LOCAL Supabase only (gated on
 * LOCAL_SUPABASE_* env vars, same contract as the database-authorization
 * suite). Real Auth/PostgREST/Storage calls; nothing is mocked.
 */

const url = process.env.LOCAL_SUPABASE_URL;
const anonKey = process.env.LOCAL_SUPABASE_ANON_KEY;
const serviceKey = process.env.LOCAL_SUPABASE_SERVICE_ROLE_KEY;
const enabled = Boolean(url && anonKey && serviceKey);

function makeClient(key: string) {
  return createClient(url!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signInClient(email: string, password: string) {
  const client = makeClient(anonKey!);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

const pngBytes = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from([0x00, 0x00, 0x00, 0x0d]),
  Buffer.from("IHDR", "ascii"),
  Buffer.alloc(8),
]);

describe.skipIf(!enabled)("Phase 2 features (local Supabase)", () => {
  let admin: SupabaseClient;
  const createdUserIds: string[] = [];
  const password = "TestPass123!";

  async function createUser(tag: string) {
    const email = `feat-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) throw error ?? new Error("createUser failed");
    createdUserIds.push(data.user.id);
    return { id: data.user.id, email };
  }

  beforeAll(() => {
    admin = makeClient(serviceKey!);
  });

  afterAll(async () => {
    for (const id of createdUserIds) {
      await admin.auth.admin.deleteUser(id).catch(() => undefined);
    }
  });

  it("rate limit RPC is atomic under concurrency and service_role-only", async () => {
    const user = await createUser("ratelimit");
    const key = `itest:${user.id}:${Date.now()}`;

    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        admin.rpc("bump_rate_limit", {
          p_key: key,
          p_limit: 5,
          p_window_seconds: 3600,
        }),
      ),
    );
    const allowed = results.filter((r) => r.data === true).length;
    expect(results.every((r) => !r.error)).toBe(true);
    expect(allowed).toBe(5);

    // The public (anon key / user JWT) path must not be able to execute it.
    const userClient = await signInClient(user.email, password);
    const { error: userRpcError } = await userClient.rpc("bump_rate_limit", {
      p_key: key,
      p_limit: 5,
      p_window_seconds: 3600,
    });
    expect(userRpcError).toBeTruthy();

    const anonClient = makeClient(anonKey!);
    const { error: anonRpcError } = await anonClient.rpc("bump_rate_limit", {
      p_key: key,
      p_limit: 5,
      p_window_seconds: 3600,
    });
    expect(anonRpcError).toBeTruthy();
  });

  it("rejects direct uploads to public buckets but allows server (service_role) uploads", async () => {
    const user = await createUser("upload");
    const userClient = await signInClient(user.email, password);
    const path = `${user.id}/direct.png`;

    const { error: directError } = await userClient.storage
      .from("post-images")
      .upload(path, pngBytes, { contentType: "image/png" });
    expect(directError).toBeTruthy();

    const { error: avatarDirectError } = await userClient.storage
      .from("avatars")
      .upload(path, pngBytes, { contentType: "image/png" });
    expect(avatarDirectError).toBeTruthy();

    const { error: serverError } = await admin.storage
      .from("post-images")
      .upload(path, pngBytes, { contentType: "image/png" });
    expect(serverError).toBeNull();
    await admin.storage.from("post-images").remove([path]);
  });

  it("account deletion removes data, deletes storage + auth user, anonymizes reviews", async () => {
    const victim = await createUser("victim");
    const other = await createUser("other");

    // Storage object belonging to the victim (server-uploaded avatar).
    const avatarPath = `${victim.id}/avatar-1.png`;
    const { error: upError } = await admin.storage
      .from("avatars")
      .upload(avatarPath, pngBytes, { contentType: "image/png" });
    expect(upError).toBeNull();
    await admin
      .from("profiles")
      .update({
        avatar_url: admin.storage.from("avatars").getPublicUrl(avatarPath).data
          .publicUrl,
      })
      .eq("id", victim.id);

    // Victim's own post (CASCADE-deleted with the profile).
    const { data: victimPost } = await admin
      .from("community_posts")
      .insert({ author_id: victim.id, content: "victim post", status: "published" })
      .select("id")
      .single();
    expect(victimPost).toBeTruthy();

    // Other member's sold+confirmed listing; victim is the buyer and has
    // left a review. The review must survive anonymized.
    const { data: listing } = await admin
      .from("listings")
      .insert({
        seller_id: other.id,
        title: "Other member listing",
        type: "sell",
        condition: "used",
        description: "Listing owned by someone else.",
        country_code: "US",
        shipping_option: "domestic",
        contact_method: "discord",
        contact_value: "other#0001",
        status: "sold",
        buyer_id: victim.id,
        buyer_confirmed: true,
        sold_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
      })
      .select("id")
      .single();
    expect(listing).toBeTruthy();

    const { data: review } = await admin
      .from("reviews")
      .insert({
        listing_id: listing!.id,
        reviewer_id: victim.id,
        reviewee_id: other.id,
        rating: 4,
        comment: "Review that must survive anonymized",
      })
      .select("id")
      .single();
    expect(review).toBeTruthy();

    const result = await deleteAccountData(admin, victim.id);
    expect(result.storageRemoved).toContain(avatarPath);

    // Auth user + profile gone.
    const { error: getUserError } = await admin.auth.admin.getUserById(victim.id);
    expect(getUserError).toBeTruthy();
    const { data: profileAfter } = await admin
      .from("profiles")
      .select("id")
      .eq("id", victim.id);
    expect(profileAfter).toHaveLength(0);

    // Storage object gone.
    const { data: listed } = await admin.storage.from("avatars").list(victim.id);
    expect(listed ?? []).toHaveLength(0);

    // Victim's post cascade-deleted; other member's listing survives.
    const { data: postAfter } = await admin
      .from("community_posts")
      .select("id")
      .eq("id", victimPost!.id);
    expect(postAfter).toHaveLength(0);
    const { data: listingAfter } = await admin
      .from("listings")
      .select("id, buyer_id")
      .eq("id", listing!.id)
      .single();
    expect(listingAfter).toBeTruthy();
    expect(listingAfter?.buyer_id).toBeNull();

    // Review survives anonymized.
    const { data: reviewAfter } = await admin
      .from("reviews")
      .select("reviewer_id, reviewee_id, rating")
      .eq("id", review!.id)
      .single();
    expect(reviewAfter?.reviewer_id).toBeNull();
    expect(reviewAfter?.reviewee_id).toBe(other.id);
    expect(reviewAfter?.rating).toBe(4);
  });
});
