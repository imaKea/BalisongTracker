"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export interface TrashItem {
  id: string;
  table: "tricks" | "balisongs" | "brands";
  label: string;
  deleted_at: string;
}

type BulkTarget =
  | { mode: "selected"; items: TrashItem[] }
  | { mode: "all" };

export function TrashClient({
  items,
  isAdmin,
}: {
  items: TrashItem[];
  isAdmin: boolean;
}) {
  const t = useTranslations("admin.trash");
  const router = useRouter();
  const [confirmTarget, setConfirmTarget] = useState<TrashItem | null>(null);
  const [bulkTarget, setBulkTarget] = useState<BulkTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const keyOf = (item: TrashItem) => `${item.table}-${item.id}`;

  const selectedItems = useMemo(
    () => items.filter((item) => selected.has(keyOf(item))),
    [items, selected]
  );
  const allSelected = items.length > 0 && selectedItems.length === items.length;
  const someSelected = selectedItems.length > 0 && !allSelected;

  function toggleOne(item: TrashItem) {
    setSelected((prev) => {
      const next = new Set(prev);
      const key = keyOf(item);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(items.map(keyOf)));
  }

  async function runAction(
    item: TrashItem,
    action: "restore" | "hard_delete"
  ) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/trash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table: item.table, id: item.id, action }),
      });
      if (res.ok) {
        setSelected((prev) => {
          const next = new Set(prev);
          next.delete(keyOf(item));
          return next;
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
      setConfirmTarget(null);
    }
  }

  async function runBulkDelete(target: BulkTarget) {
    setBusy(true);
    try {
      const body =
        target.mode === "all"
          ? { action: "hard_delete_all" }
          : {
              action: "hard_delete_bulk",
              items: target.items.map(({ table, id }) => ({ table, id })),
            };

      const res = await fetch("/api/admin/trash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setSelected(new Set());
        router.refresh();
      }
    } finally {
      setBusy(false);
      setBulkTarget(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="display-section text-foreground">{t("title")}</h1>
        {isAdmin && items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={busy || selectedItems.length === 0}
              onClick={() =>
                setBulkTarget({ mode: "selected", items: selectedItems })
              }
            >
              {t("deleteSelected", { count: selectedItems.length })}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={() => setBulkTarget({ mode: "all" })}
            >
              {t("deleteAll")}
            </Button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="py-10 pt-10 text-center text-sm text-muted-foreground">
            {t("empty")}
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-xl border border-border bg-card">
          {isAdmin && (
            <div className="flex items-center gap-3 border-b border-outline px-4 py-2.5">
              <Checkbox
                checked={allSelected ? true : someSelected ? "indeterminate" : false}
                onCheckedChange={toggleAll}
                aria-label={t("selectAll")}
              />
              <span className="text-xs font-medium text-muted-foreground">
                {t("selectAll")}
              </span>
              {selectedItems.length > 0 && (
                <span className="ml-auto text-xs text-muted-foreground">
                  {t("selectedCount", { count: selectedItems.length })}
                </span>
              )}
            </div>
          )}
          <div className="divide-y divide-border">
            {items.map((item) => (
              <div
                key={keyOf(item)}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  {isAdmin && (
                    <Checkbox
                      checked={selected.has(keyOf(item))}
                      onCheckedChange={() => toggleOne(item)}
                      aria-label={item.label}
                    />
                  )}
                  <Badge variant="secondary" className="uppercase">
                    {item.table}
                  </Badge>
                  <span className="font-medium text-sm">{item.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(item.deleted_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => runAction(item, "restore")}
                  >
                    {t("restore")}
                  </Button>
                  {isAdmin && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => setConfirmTarget(item)}
                    >
                      {t("hardDelete")}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => !open && setConfirmTarget(null)}
        title={t("hardDelete")}
        description={t("confirmOne", { label: confirmTarget?.label ?? "" })}
        destructive
        loading={busy}
        onConfirm={() => {
          if (confirmTarget) {
            return runAction(confirmTarget, "hard_delete");
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(bulkTarget)}
        onOpenChange={(open) => !open && setBulkTarget(null)}
        title={
          bulkTarget?.mode === "all" ? t("deleteAll") : t("deleteSelected", {
            count: bulkTarget?.mode === "selected" ? bulkTarget.items.length : 0,
          })
        }
        description={
          bulkTarget?.mode === "all"
            ? t("confirmAll")
            : t("confirmSelected", {
                count:
                  bulkTarget?.mode === "selected"
                    ? bulkTarget.items.length
                    : 0,
              })
        }
        destructive
        loading={busy}
        onConfirm={() => {
          if (bulkTarget) {
            return runBulkDelete(bulkTarget);
          }
        }}
      />
    </div>
  );
}
