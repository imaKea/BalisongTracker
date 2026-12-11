import type { ComponentProps } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Link } from "@/i18n/navigation";
import { CommunityComposer } from "@/components/community/CommunityComposer";
import { CommunityFeedClient } from "@/components/community/CommunityFeedClient";
import { Button } from "@/components/ui/button";

export default async function CommunityPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { locale } = await params;
  const { tab } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("common");
  const tFeed = await getTranslations("communityFeed");
  const supabase = await createServerSupabaseClient();
  const authResult = supabase ? await supabase.auth.getUser() : null;
  const user = authResult?.data.user ?? null;

  let query = supabase
    ? supabase
        .from("community_posts")
        .select("id, content, excerpt, category, created_at, author_id, image_url, profiles!author_id(display_name, username)")
        .eq("status", "published")
        .eq("visibility", "public")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(20)
    : null;

  if (tab === "following" && user && query) {
    const { data: follows } = await supabase!.from("follows").select("following_id").eq("follower_id", user.id);
    const ids = (follows ?? []).map((f) => f.following_id);
    query = ids.length ? query.in("author_id", ids) : null;
  }

  const posts = query ? (await query).data : [];

  return (
    <div className="site-container max-w-3xl py-10 md:py-14">
      <div className="mb-6">
        <h1 className="display-page text-foreground">{t("community.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("community.pageDescription")}</p>
        <div className="mt-4 flex gap-2">
          <Link href="/community" className={`rounded-full border px-3 py-1 text-sm ${tab !== "following" ? "border-steel text-steel" : "border-outline text-muted-foreground"}`}>{t("community.latest")}</Link>
          <Link href="/community?tab=following" className={`rounded-full border px-3 py-1 text-sm ${tab === "following" ? "border-steel text-steel" : "border-outline text-muted-foreground"}`}>{t("community.following")}</Link>
        </div>
      </div>

      {user ? <CommunityComposer /> : null}

      {tab === "following" && !user ? (
        <div className="shell-card space-y-2 p-5">
          <p className="text-sm font-medium text-foreground">{tFeed("followingSignInTitle")}</p>
          <p className="text-sm text-muted-foreground">{tFeed("followingSignInBody")}</p>
          <Button asChild size="sm"><Link href="/login">{tFeed("signInButton")}</Link></Button>
        </div>
      ) : (
        <CommunityFeedClient initialPosts={(posts ?? []) as unknown as ComponentProps<typeof CommunityFeedClient>["initialPosts"]} />
      )}
    </div>
  );
}
