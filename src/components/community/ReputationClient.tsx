"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Badge = { badge_type?: string; criteria_en?: string; criteria_vi?: string; earned_at?: string; type?: string; description_en?: string; description_vi?: string; requirements?: string[] };

export function ReputationClient() {
  const t = useTranslations("reputation");
  const locale = useLocale();
  const [badges, setBadges] = useState<Badge[]>([]);
  const [criteria, setCriteria] = useState<Badge[]>([]);
  const [helpfulCount, setHelpfulCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true); setError(null);
    try {
      const [rep, all] = await Promise.all([
        fetch("/api/reputation", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/reputation/badges", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (rep.error || all.error) { setError(t("failed")); return; }
      setBadges(Array.isArray(rep.badges) ? rep.badges : []);
      setHelpfulCount(rep.helpfulCount || 0);
      setCriteria(Array.isArray(all.badges) ? all.badges : []);
    } catch {
      setError(t("failed"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rep, all] = await Promise.all([
          fetch("/api/reputation", { cache: "no-store" }).then((r) => r.json()),
          fetch("/api/reputation/badges", { cache: "no-store" }).then((r) => r.json()),
        ]);
        if (cancelled) return;
        if (rep?.error || all?.error) { setError(t("failed")); return; }
        setBadges(Array.isArray(rep?.badges) ? rep.badges : []);
        setHelpfulCount(rep?.helpfulCount || 0);
        setCriteria(Array.isArray(all?.badges) ? all.badges : []);
      } catch {
        if (!cancelled) setError(t("failed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [t]);

  const label = (b: Badge) => (locale === "vi" ? (b.criteria_vi || b.description_vi) : (b.criteria_en || b.description_en)) || b.badge_type || b.type || t("badge");

  return (
    <div className="site-container max-w-3xl space-y-6 py-10 md:py-14">
      <div>
        <h1 className="display-page text-foreground">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>
      {loading ? <p className="text-sm text-muted-foreground">{t("loading")}</p> : error ? (
        <div className="space-y-2"><p className="text-sm text-danger">{error}</p><Button variant="outline" size="sm" onClick={load}>{t("retry")}</Button></div>
      ) : (
        <>
          <Card>
            <CardHeader><CardTitle className="text-base">{t("overview")}</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-4 text-sm">
              <p><span className="font-medium">{badges.length}</span> {t("badges")}</p>
              <p><span className="font-medium">{helpfulCount}</span> {t("helpful")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">{t("earnedBadges")}</CardTitle></CardHeader>
            <CardContent>
              {badges.length === 0 ? <p className="text-sm text-muted-foreground">{t("noBadges")}</p> : (
                <div className="flex flex-wrap gap-2">
                  {badges.map((b, i) => <Badge key={i} variant="secondary">{label(b)}</Badge>)}
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">{t("badgeCriteria")}</CardTitle></CardHeader>
            <CardContent>
              {criteria.length === 0 ? <p className="text-sm text-muted-foreground">{t("noCriteria")}</p> : (
                <ul className="space-y-3">
                  {criteria.map((b, i) => (
                    <li key={i} className="rounded-lg border border-outline p-3">
                      <p className="text-sm font-medium">{label(b)}</p>
                      {b.requirements?.length ? <ul className="mt-2 list-inside list-disc text-xs text-muted-foreground">{b.requirements.map((r, j) => <li key={j}>{r}</li>)}</ul> : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
