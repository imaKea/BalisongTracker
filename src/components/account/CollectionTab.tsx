"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2 } from "lucide-react";

export type CollectionListType =
  | "using"
  | "collection"
  | "wishlist"
  | "want_to_trade";

export interface CollectionItemRow {
  id: string;
  list_type: CollectionListType;
  custom_name: string | null;
  notes: string | null;
  balisong: {
    id: string;
    name: string;
    slug: string;
    is_clone: boolean;
  } | null;
}

export interface CatalogOption {
  id: string;
  name: string;
}

const LIST_TYPES: CollectionListType[] = [
  "using",
  "collection",
  "wishlist",
  "want_to_trade",
];

export function CollectionTab({
  items,
  catalogOptions,
}: {
  items: CollectionItemRow[];
  catalogOptions: CatalogOption[];
}) {
  const t = useTranslations("collection");
  const router = useRouter();

  const [listType, setListType] = useState<CollectionListType>("collection");
  const [balisongId, setBalisongId] = useState("");
  const [customName, setCustomName] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!balisongId && !customName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/collection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          balisongId: balisongId || undefined,
          customName: balisongId ? undefined : customName.trim(),
          listType,
          notes: notes.trim() || undefined,
        }),
      });
      if (res.ok) {
        setBalisongId("");
        setCustomName("");
        setNotes("");
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(id: string) {
    const res = await fetch("/api/collection", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("listType")}</Label>
              <select
                value={listType}
                onChange={(e) =>
                  setListType(e.target.value as CollectionListType)
                }
                className="select-field"
              >
                {LIST_TYPES.map((lt) => (
                  <option key={lt} value={lt}>
                    {t(`lists.${lt}`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>{t("addFromCatalog")}</Label>
              <select
                value={balisongId}
                onChange={(e) => setBalisongId(e.target.value)}
                className="select-field"
              >
                <option value="">—</option>
                {catalogOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {!balisongId && (
              <div className="space-y-1.5">
                <Label>{t("addCustom")}</Label>
                <Input
                  placeholder={t("customPlaceholder")}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input
                placeholder={t("notesPlaceholder")}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Button type="submit" size="sm" disabled={saving}>
                <Plus className="h-4 w-4" />
                {t("addButton")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {LIST_TYPES.map((lt) => {
          const group = items.filter((i) => i.list_type === lt);
          return (
            <Card key={lt}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  {t(`lists.${lt}`)} ({group.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {group.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("emptyList")}
                  </p>
                ) : (
                  <ul className="divide-y divide-border text-sm">
                    {group.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {item.balisong ? (
                              <Link
                                href={`/balisongs/${item.balisong.slug}`}
                                className="truncate font-medium hover:text-steel"
                              >
                                {item.balisong.name}
                              </Link>
                            ) : (
                              <span className="font-medium truncate">
                                {item.custom_name}
                              </span>
                            )}
                            {item.balisong?.is_clone && (
                              <Badge variant="danger">CLONE</Badge>
                            )}
                          </div>
                          {item.notes && (
                            <p className="text-xs text-muted-foreground truncate">
                              {item.notes}
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => handleRemove(item.id)}
                        >
                          <Trash2 className="h-4 w-4 text-danger" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
