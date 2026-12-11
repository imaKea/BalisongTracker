"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Result = { id: string; display_name: string | null; username: string | null; avatar_url: string | null; country_code: string | null };
const HISTORY_KEY = "bt-search-history";

export function GlobalSearch({ onDone }: { onDone?: () => void }) {
  const t = useTranslations("globalSearch");
  const router = useRouter();
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [index, setIndex] = useState(-1);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Deferred so history is read after mount, never during the effect body.
    const id = setTimeout(() => {
      try { setHistory(JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]")); } catch {}
      ref.current?.focus();
    }, 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const id = setTimeout(async () => {
      const q = term.trim();
      if (q.length < 2) {
        setResults([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`/api/members/search?query=${encodeURIComponent(q)}&page=1`, { signal: controller.signal });
        const d = await res.json().catch(() => null);
        if (!controller.signal.aborted) setResults(Array.isArray(d?.members) ? d.members.slice(0, 6) : []);
      } catch {
        if (!controller.signal.aborted) setResults([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => { clearTimeout(id); controller.abort(); };
  }, [term]);

  function pushHistory(q: string) {
    if (!q) return;
    const next = [q, ...history.filter((h) => h !== q)].slice(0, 8);
    setHistory(next);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  }

  function go(q = term) {
    if (!q.trim()) { router.push("/members"); onDone?.(); return; }
    pushHistory(q.trim());
    router.push(`/members?q=${encodeURIComponent(q.trim())}`);
    onDone?.();
  }

  function goProfile(r: Result) {
    pushHistory(r.display_name || r.username || "");
    router.push(`/u/${encodeURIComponent(r.display_name || r.username || "")}`);
    onDone?.();
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, -1)); }
    else if (e.key === "Enter") {
      e.preventDefault();
      if (index >= 0 && results[index]) goProfile(results[index]);
      else go();
    } else if (e.key === "Escape") onDone?.();
  }

  function clearHistory() {
    setHistory([]); localStorage.removeItem(HISTORY_KEY);
  }

  return (
    <div className="relative">
      <div className="flex gap-2">
        <Input ref={ref} value={term} onChange={(e) => { setTerm(e.target.value); setIndex(-1); }} onKeyDown={onKey} placeholder={t("placeholder")} aria-label={t("placeholder")} />
        <Button type="button" size="sm" onClick={() => go()}>{t("search")}</Button>
      </div>
      {term.trim().length < 2 && history.length > 0 ? (
        <div className="mt-2 rounded-lg border border-outline bg-surface p-2">
          <div className="flex items-center justify-between px-1 pb-1 text-xs text-muted-foreground">
            <span>{t("recent")}</span>
            <button type="button" onClick={clearHistory} className="hover:text-danger">{t("clear")}</button>
          </div>
          {history.map((h) => <button key={h} type="button" onClick={() => { setTerm(h); go(h); }} className="block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-surface-raised">{h}</button>)}
        </div>
      ) : null}
      {term.trim().length >= 2 ? (
        <div className="mt-2 rounded-lg border border-outline bg-surface p-1">
          {loading ? <p className="px-2 py-2 text-xs text-muted-foreground">{t("searching")}</p> : results.length === 0 ? (
            <p className="px-2 py-2 text-xs text-muted-foreground">{t("noResults")}</p>
          ) : results.map((r, i) => (
            <button key={r.id} type="button" onClick={() => goProfile(r)} onMouseEnter={() => setIndex(i)} className={`flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm ${i === index ? "bg-surface-raised" : ""}`}>
              {r.avatar_url ? <img src={r.avatar_url} alt="" className="h-7 w-7 rounded-full object-cover" /> : <div className="h-7 w-7 rounded-full bg-surface-raised" />}
              <span className="truncate font-medium">{r.display_name || r.username || t("member")}</span>
              {r.username ? <span className="truncate text-xs text-muted-foreground">@{r.username}</span> : null}
            </button>
          ))}
          <button type="button" onClick={() => go()} className="mt-1 w-full rounded px-2 py-2 text-left text-xs text-primary hover:bg-surface-raised">{t("viewAll")}</button>
        </div>
      ) : null}
    </div>
  );
}
