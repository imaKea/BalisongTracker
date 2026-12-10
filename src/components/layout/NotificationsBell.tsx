"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

type NotificationRow = {
  id: string;
  type: string;
  title_en: string;
  title_vi: string;
  body_en: string | null;
  body_vi: string | null;
  link_url: string | null;
  read_at: string | null;
  created_at: string;
};

export function NotificationsBell() {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as { notifications?: NotificationRow[] } | null;
      if (res.ok && data?.notifications) setItems(data.notifications);
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const unread = items.filter((n) => !n.read_at).length;

  async function markAllRead() {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
    setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() })));
  }

  async function markOneRead(id: string) {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: n.read_at || new Date().toISOString() } : n)));
  }

  return (
    <div className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("title")}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="relative"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 inline-flex h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
        )}
      </Button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-outline bg-surface p-2 shadow-lg">
          <div className="mb-2 flex items-center justify-between gap-2 px-2">
            <p className="text-sm font-medium text-foreground">{t("title")}</p>
            {unread > 0 && (
              <button type="button" className="text-xs text-steel hover:underline" onClick={markAllRead}>
                {t("markAllRead")}
              </button>
            )}
          </div>
          {!loaded ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">{t("loading")}</p>
          ) : items.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">{t("empty")}</p>
          ) : (
            <ul className="max-h-80 space-y-1 overflow-auto">
              {items.slice(0, 12).map((n) => {
                const title = locale === "vi" ? n.title_vi : n.title_en;
                const body = locale === "vi" ? n.body_vi : n.body_en;
                const inner = (
                  <div className={`rounded-lg px-2 py-2 text-sm ${n.read_at ? "text-muted-foreground" : "bg-surface-raised text-foreground"}`}>
                    <p className="font-medium leading-snug">{title}</p>
                    {body ? <p className="mt-0.5 text-xs leading-relaxed">{body}</p> : null}
                  </div>
                );
                return (
                  <li key={n.id}>
                    {n.link_url ? (
                      <Link href={n.link_url} onClick={() => { void markOneRead(n.id); setOpen(false); }} className="block">
                        {inner}
                      </Link>
                    ) : (
                      <button type="button" className="block w-full text-left" onClick={() => void markOneRead(n.id)}>
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
