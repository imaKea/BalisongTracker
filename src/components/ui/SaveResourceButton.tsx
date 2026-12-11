"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function SaveResourceButton({ resourceType, resourceId }: { resourceType: "trick"|"balisong"; resourceId: string }) {
  const t = useTranslations("common");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch(`/api/saved?checkResourceType=${resourceType}&checkResourceId=${resourceId}`, { cache:"no-store" })
      .then(r=>r.json()).then(d=>{ if (d?.saved) setSaved(true); }).catch(()=>{});
  }, [resourceType, resourceId]);
  async function toggle() {
    setBusy(true);
    try {
      const res = await fetch(saved ? `/api/saved?resourceType=${resourceType}&resourceId=${resourceId}` : "/api/saved", {
        method: saved ? "DELETE" : "POST",
        headers: saved ? undefined : { "Content-Type": "application/json" },
        body: saved ? undefined : JSON.stringify({ resourceType, resourceId }),
      });
      if (res.ok) setSaved(!saved);
    } finally { setBusy(false); }
  }
  return <Button type="button" size="sm" variant="outline" disabled={busy} onClick={toggle}>{saved ? t("saved") : t("save")}</Button>;
}
