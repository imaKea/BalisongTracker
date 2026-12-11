"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Post = { id: string; content: string; excerpt: string | null; category: string; created_at: string; image_url?: string | null; profiles?: { display_name: string | null; username: string | null } | null };

export function CommunityFeedClient({ initialPosts }: { initialPosts: Post[] }) {
  const t = useTranslations("communityFeed");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function search(q = query, c = category) {
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("query", q.trim());
      if (c !== "all") params.set("category", c);
      const res = await fetch(`/api/community/posts?${params}`, { cache: "no-store" });
      const d = await res.json().catch(() => null);
      if (!res.ok) { setError(d?.error || t("failed")); return; }
      setPosts(Array.isArray(d?.posts) ? d.posts : []);
    } catch {
      setError(t("failed"));
    } finally { setLoading(false); }
  }

  async function savePost(postId: string) {
    setNotice(null);
    const res = await fetch("/api/saved", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postId }) });
    setNotice(res.ok ? tc("saved") : tc("failed"));
  }

  async function sharePost(postId: string) {
    const url = `${window.location.origin}/${locale}/community/${postId}`;
    try {
      if (navigator.share) { await navigator.share({ url }); return; }
      await navigator.clipboard.writeText(url);
      setNotice(tc("copied") || "Copied link");
    } catch { /* ignore */ }
  }

  async function markHelpful(postId: string) {
    const res = await fetch("/api/community/helpful", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postId }) }).catch(()=>null);
    setNotice(res && res.ok ? (tc("helpful") || "Helpful") : (tc("failed") || "Failed"));
  }

  const categories = ["all", "discussion", "help", "knowledge", "announcement"];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") search(); }} placeholder={t("search")} className="max-w-sm" />
        <select value={category} onChange={(e) => { setCategory(e.target.value); search(query, e.target.value); }} className="rounded-lg border border-outline bg-surface px-3 py-2 text-sm">
          {categories.map((c) => <option key={c} value={c}>{c === "all" ? t("all") : t(c)}</option>)}
        </select>
        <Button type="button" size="sm" onClick={() => search()}>{t("searchButton")}</Button>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {notice ? <p className="text-sm text-steel">{notice}</p> : null}
      {loading ? <p className="text-sm text-muted-foreground">{t("loading")}</p> : posts.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : posts.map((post) => (
        <Card key={post.id}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              <Link href={`/community/${post.id}`} className="hover:text-steel">{(post.excerpt || post.content || "").slice(0, 80) || t("post")}</Link>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="line-clamp-3 whitespace-pre-wrap text-sm text-muted-foreground">{post.content}</p>
            {post.image_url ? <img src={post.image_url} alt="" className="mt-3 max-h-64 rounded-lg border border-outline" /> : null}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{post.profiles?.display_name || post.profiles?.username || t("member")} · {t(post.category)}</span>
              <div className="flex items-center gap-2">
                <span>{new Date(post.created_at).toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US")}</span>
                <button type="button" onClick={() => savePost(post.id)} className="text-primary hover:underline">{tc("save")}</button>
                <button type="button" onClick={() => markHelpful(post.id)} className="text-primary hover:underline">{tc("helpful") || "Helpful"}</button>
                <button type="button" onClick={() => sharePost(post.id)} className="text-primary hover:underline">{tc("share") || "Share"}</button>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
