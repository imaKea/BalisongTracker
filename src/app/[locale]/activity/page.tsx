import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { Link } from "@/i18n/navigation";
import { Card, CardContent } from "@/components/ui/card";

export default async function ActivityPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("activity");
  const { userId } = await getCurrentUserAndProfile();
  if (!userId) redirect(`/${locale}/login`);

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return <div className="site-container py-10">Service unavailable.</div>;
  }

  const [postsRes, commentsRes, progressRes] = await Promise.all([
    supabase
      .from("community_posts")
      .select("id, excerpt, content, created_at")
      .eq("author_id", userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("comments")
      .select("id, post_id, content, created_at")
      .eq("author_id", userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("user_trick_progress")
      .select("id, status, updated_at, trick:tricks(name_en, name_vi, slug)")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(10),
  ]);

  const items: Array<{ id: string; type: string; text: string; at: string; href?: string }> = [];
  for (const p of postsRes.data ?? []) {
    items.push({ id: `post-${p.id}`, type: t("post"), text: (p.excerpt || p.content || "").slice(0, 120), at: p.created_at, href: `/community/${p.id}` });
  }
  for (const c of commentsRes.data ?? []) {
    items.push({ id: `comment-${c.id}`, type: t("comment"), text: (c.content || "").slice(0, 120), at: c.created_at, href: c.post_id ? `/community/${c.post_id}` : undefined });
  }
  type ProgressRow = {
    id: string;
    status: string;
    updated_at: string;
    trick: { name_en: string | null; name_vi: string | null; slug: string } | null;
  };
  for (const pr of (progressRes.data ?? []) as unknown as ProgressRow[]) {
    const trickName = locale === "vi" ? (pr.trick?.name_vi || pr.trick?.name_en) : (pr.trick?.name_en || pr.trick?.name_vi);
    items.push({ id: `progress-${pr.id}`, type: t("trickProgress"), text: `${trickName || t("trick")}: ${pr.status}`, at: pr.updated_at, href: pr.trick?.slug ? `/tricks/${pr.trick.slug}` : undefined });
  }
  items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <div className="site-container max-w-3xl py-10 md:py-14">
      <div className="mb-6">
        <h1 className="display-page text-foreground">{t("title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>
      <div className="space-y-3">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          items.map((item) => (
            <Card key={item.id}>
              <CardContent className="p-4 pt-4">
                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{item.type}</span>
                  <span>{new Date(item.at).toLocaleString(locale === "vi" ? "vi-VN" : "en-US")}</span>
                </div>
                <p className="mt-2 text-sm text-foreground whitespace-pre-wrap">{item.text}</p>
                {item.href ? <Link href={item.href} className="mt-2 inline-block text-xs text-primary hover:underline">{t("view")}</Link> : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}