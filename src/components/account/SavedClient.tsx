"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Saved = { id: string; content: string; excerpt: string | null; category: string; created_at: string; saved_at: string; profiles?: { display_name: string | null; username: string | null } | null };
type SavedRes = { saved_at:string; resource_type:'trick'|'balisong'; resource_id:string; resource:{id:string; slug:string; name?:string; name_en?:string; name_vi?:string; brand?:string; difficulty?:string} };

export function SavedClient() {
  const t = useTranslations("saved");
  const tFeed = useTranslations("communityFeed");
  const locale = useLocale();
  const [items, setItems] = useState<Saved[]>([]);
  const [resources, setResources] = useState<SavedRes[]>([]);
  const [tab, setTab] = useState<'posts'|'resources'>('posts');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  async function load() {
    setLoading(true); setError(null);
    try {
      const res = await fetch("/api/saved", { cache: "no-store" });
      const d = await res.json().catch(() => null);
      if (!res.ok) { setError(d?.error || t("failed")); return; }
      setItems(Array.isArray(d?.savedPosts) ? d.savedPosts : []);
      setResources(Array.isArray(d?.savedResources) ? d.savedResources : []);
    } catch {
      setError(t("failed"));
    } finally { setLoading(false); }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/saved", { cache: "no-store" });
        const d = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok) { setError(t("failed")); return; }
        setItems(Array.isArray(d?.savedPosts) ? d.savedPosts : []);
        setResources(Array.isArray(d?.savedResources) ? d.savedResources : []);
      } catch {
        if (!cancelled) setError(t("failed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [t]);

  async function remove(id: string) {
    const res = await fetch(`/api/saved?postId=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) setItems((p) => p.filter((x) => x.id !== id));
  }
  async function removeResource(r: SavedRes) {
    const res = await fetch(`/api/saved?resourceType=${encodeURIComponent(r.resource_type)}&resourceId=${encodeURIComponent(r.resource_id)}`, { method: "DELETE" });
    if (res.ok) setResources((p)=>p.filter((x)=>!(x.resource_type===r.resource_type && x.resource_id===r.resource_id)));
  }

  const categories = useMemo(() => ["all", ...new Set(items.map((i) => i.category))], [items]);
  const visible = items.filter((i) =>
    (category === "all" || i.category === category) &&
    (!query || (i.content + (i.excerpt || "")).toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <div className="site-container max-w-3xl py-10 md:py-14">
      <div className="mb-6">
        <h1 className="display-page text-foreground">{t("title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="sm" variant={tab==='posts'?'default':'outline'} onClick={()=>setTab('posts')}>{t('postsTab')}</Button>
        <Button size="sm" variant={tab==='resources'?'default':'outline'} onClick={()=>setTab('resources')}>{t('resourcesTab')}</Button>
      </div>
      {tab==='posts' && <div className="mb-4 flex flex-wrap gap-3">
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} className="max-w-sm" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-outline bg-surface px-3 py-2 text-sm">
          {categories.map((c) => <option key={c} value={c}>{c === "all" ? t("all") : c}</option>)}
        </select>
      </div>}
      {loading ? <p className="text-sm text-muted-foreground">{t("loading")}</p> : error ? (
        <div className="space-y-2"><p className="text-sm text-danger">{error}</p><Button variant="outline" size="sm" onClick={load}>{t("retry")}</Button></div>
      ) : visible.length === 0 ? <p className="text-sm text-muted-foreground">{t("empty")}</p> : (
        <div className="space-y-4">
          {visible.map((post) => (
            <Card key={post.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  <Link href={`/community/${post.id}`} className="hover:text-steel">{(post.excerpt || post.content || "").slice(0, 80) || t("post")}</Link>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="line-clamp-3 whitespace-pre-wrap text-sm text-muted-foreground">{post.content}</p>
                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{post.profiles?.display_name || post.profiles?.username || t("member")} · {tFeed(post.category)}</span>
                  <div className="flex items-center gap-3">
                    <span>{new Date(post.saved_at).toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US")}</span>
                    <button type="button" onClick={() => remove(post.id)} className="text-danger hover:underline">{t("remove")}</button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
