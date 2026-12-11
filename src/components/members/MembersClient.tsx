"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FollowButton } from "@/components/ui/FollowButton";
import { LayoutGrid, List } from "lucide-react";

type Member = {
  id: string; display_name: string | null; username: string | null;
  country_code: string | null; avatar_url: string | null; joined_at: string; is_verified: boolean; is_following?: boolean;
};

const PAGE_SIZE = 20;

export function MembersClient() {
  const t = useTranslations("members");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const [query, setQuery] = useState(initialQuery);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [category, setCategory] = useState("recent");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  async function load(q = query, c = category, p = page) {
    setLoading(true); setError(null);
    try {
      const url = q.trim().length >= 2
        ? `/api/members/search?query=${encodeURIComponent(q.trim())}&page=${p}`
        : `/api/members/discover?category=${c}&page=${p}`;
      const res = await fetch(url, { cache: "no-store" });
      const d = await res.json().catch(() => null);
      if (!res.ok) { setError(d?.error || t("failed")); return; }
      setMembers(Array.isArray(d?.members) ? d.members : []);
      setTotal(typeof d?.total === "number" ? d.total : 0);
    } catch { setError(t("failed")); } finally { setLoading(false); }
  }

  useEffect(() => {
    const id = setTimeout(() => load(query, category, 1), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, category]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const name = (m: Member) => m.display_name || m.username || tCommon("members.member");
  const flag = (m: Member) => m.country_code ? m.country_code.toUpperCase() : null;

  return (
    <div className="site-container max-w-5xl mx-auto py-10 md:py-14">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="display-page text-foreground">{t("title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <div className="mx-auto mt-6 flex max-w-2xl flex-wrap items-center justify-center gap-3">
        <Input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder={tCommon("members.searchPlaceholder")} className="min-w-[12rem] flex-1" />
        <div className="flex gap-1 rounded-lg border border-outline p-1">
          <button type="button" aria-label={t("grid")} onClick={() => setView("grid")} className={`rounded p-1.5 ${view === "grid" ? "bg-surface-raised text-steel" : "text-muted-foreground"}`}><LayoutGrid className="h-4 w-4" /></button>
          <button type="button" aria-label={t("list")} onClick={() => setView("list")} className={`rounded p-1.5 ${view === "list" ? "bg-surface-raised text-steel" : "text-muted-foreground"}`}><List className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {["recent", "active", "suggested"].map((c) => (
          <Button key={c} type="button" size="sm" variant={category === c && query.length < 2 ? "secondary" : "outline"} onClick={() => { setQuery(""); setCategory(c); setPage(1); }}>{t(c)}</Button>
        ))}
      </div>

      <div className="mt-8">
        {loading ? <p className="text-center text-sm text-muted-foreground">{tCommon("members.searching")}</p> : error ? (
          <div className="text-center space-y-2"><p className="text-sm text-danger">{error}</p><Button variant="outline" size="sm" onClick={() => load()}>{tCommon("members.retry")}</Button></div>
        ) : members.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">{query.length > 0 ? tCommon("members.noResults") : t("empty")}</p>
        ) : view === "grid" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((m) => (
              <Card key={m.id} className="transition-colors hover:border-steel">
                <Link href={`/u/${encodeURIComponent(name(m))}`} className="block p-4">
                  <div className="flex items-center gap-3">
                    {m.avatar_url ? <img src={m.avatar_url} alt="" className="h-12 w-12 rounded-full object-cover" /> : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-raised font-mono text-sm font-semibold text-steel">{name(m).charAt(0).toUpperCase()}</div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{name(m)}</p>
                      {m.username ? <p className="truncate text-xs text-muted-foreground">@{m.username}</p> : null}
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {flag(m) ? `${flag(m)} · ` : ""}{tCommon("members.joinDate", { date: new Date(m.joined_at).toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US") })}
                  </p>
                </Link>
                <div className="flex items-center gap-2 px-4 pb-4">
                  {m.is_verified ? <Badge variant="secondary">{tCommon("verified")}</Badge> : null}
                  <FollowButton userId={m.id} initialFollowing={m.is_following} />
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <div className="mx-auto max-w-2xl space-y-2">
            {members.map((m) => (
              <Card key={m.id}>
                <CardContent className="flex items-center justify-between gap-3 p-3 pt-3">
                  <Link href={`/u/${encodeURIComponent(name(m))}`} className="flex min-w-0 items-center gap-3 hover:text-steel">
                    {m.avatar_url ? <img src={m.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" /> : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-raised font-mono text-sm text-steel">{name(m).charAt(0).toUpperCase()}</div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{name(m)}</p>
                      <p className="truncate text-xs text-muted-foreground">{flag(m) ? `${flag(m)} · ` : ""}{new Date(m.joined_at).toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US")}</p>
                    </div>
                  </Link>
                  <FollowButton userId={m.id} initialFollowing={m.is_following} />
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {!loading && !error && pages > 1 ? (
          <div className="mt-6 flex items-center justify-center gap-3">
            <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => { const p = page - 1; setPage(p); load(query, category, p); }}>{t("previous")}</Button>
            <span className="text-xs text-muted-foreground">{t("pageInfo", { page, pages })}</span>
            <Button type="button" size="sm" variant="outline" disabled={page >= pages} onClick={() => { const p = page + 1; setPage(p); load(query, category, p); }}>{t("next")}</Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
