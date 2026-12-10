"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Download, Upload, Image as ImageIcon, Pencil } from "lucide-react";
import { compressImageToWebP } from "@/lib/images/compress";
import type { HandleType, PivotType } from "@/types/database";

export interface AdminBrandRow {
  id: string;
  name: string;
  slug: string;
  website_url: string | null;
}

export interface AdminBalisongRow {
  id: string;
  brand_id: string;
  brand_name: string;
  name: string;
  slug: string;
  handle_type: HandleType;
  pivot_type: PivotType | null;
  approx_price: number | null;
  currency: string;
  materials: string | null;
  description_en: string | null;
  description_vi: string | null;
  is_clone: boolean;
  status: "published" | "hidden";
}

export function AdminBalisongsClient({
  brands,
  balisongs,
}: {
  brands: AdminBrandRow[];
  balisongs: AdminBalisongRow[];
}) {
  const t = useTranslations("admin.balisongs");
  const tCommon = useTranslations("common");
  const router = useRouter();

  const [tab, setTab] = useState<"balisongs" | "brands">("balisongs");
  const [showBrandForm, setShowBrandForm] = useState(false);
  const [showBalisongForm, setShowBalisongForm] = useState(false);
  const [editingBrandId, setEditingBrandId] = useState<string | null>(null);
  const [editingBalisongId, setEditingBalisongId] = useState<string | null>(null);

  // Brand form
  const [brandName, setBrandName] = useState("");
  const [brandSlug, setBrandSlug] = useState("");
  const [brandWebsite, setBrandWebsite] = useState("");

  // Balisong form
  const [brandId, setBrandId] = useState(brands[0]?.id || "");
  const [baliName, setBaliName] = useState("");
  const [baliSlug, setBaliSlug] = useState("");
  const [handleType, setHandleType] = useState<HandleType>("channel");
  const [pivotType, setPivotType] = useState<PivotType | "">("");
  const [descEn, setDescEn] = useState("");
  const [descVi, setDescVi] = useState("");
  const [storeUrl, setStoreUrl] = useState("");
  const [creditText, setCreditText] = useState("");
  const [baliPrice, setBaliPrice] = useState("");
  const [baliCurrency, setBaliCurrency] = useState("USD");
  const [baliMaterials, setBaliMaterials] = useState("");
  const [isClone, setIsClone] = useState(false);
  const [cloneOfText, setCloneOfText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [googleSheetUrl, setGoogleSheetUrl] = useState("");
  const [showGoogleImport, setShowGoogleImport] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selectedBalisongIds, setSelectedBalisongIds] = useState<string[]>([]);
  const [selectedBrandIds, setSelectedBrandIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [tableResetKey, setTableResetKey] = useState(0);

  async function handleSaveBrand(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/balisongs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingBrandId ?? undefined,
          entity: "brand",
          name: brandName,
          slug: brandSlug,
          websiteUrl: brandWebsite,
        }),
      });
      if (res.ok) {
        setShowBrandForm(false);
        setEditingBrandId(null);
        setBrandName("");
        setBrandSlug("");
        setBrandWebsite("");
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveBalisong(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError("");
    try {
      const res = await fetch("/api/admin/balisongs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingBalisongId ?? undefined,
          entity: "balisong",
          brandId,
          name: baliName,
          slug: baliSlug,
          handleType,
          pivotType: pivotType || null,
          descriptionEn: descEn,
          descriptionVi: descVi,
          officialStoreUrl: storeUrl,
          sourceCreditText: creditText,
          isClone,
          cloneOfText,
          approxPrice: baliPrice !== "" ? Number(baliPrice) : null,
          currency: baliCurrency || "USD",
          materials: baliMaterials || null,
          status: "published",
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        setSaveError(data?.error || "Save failed");
        return;
      }
      setShowBalisongForm(false);
      setEditingBalisongId(null);
      setBaliName("");
      setBaliSlug("");
      setStoreUrl("");
      setCreditText("");
      setIsClone(false);
      setCloneOfText("");
      setPivotType("");
      setDescEn("");
      setDescVi("");
      setBaliPrice("");
      setBaliCurrency("USD");
      setBaliMaterials("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const normalizeKey = (s: string) =>
    (s ?? "").toLowerCase().trim().replace(/[^a-z0-9\u00c0-\u1eff]+/gi, " ").trim();

  function pickValue(
    headers: string[],
    row: Array<string | undefined> | undefined,
    aliases: string[],
  ): string {
    if (!row) return "";
    for (let i = 0; i < headers.length; i++) {
      const h = normalizeKey(headers[i] ?? "");
      if (aliases.some((a) => h === normalizeKey(a))) {
        const v = row[i];
        if (v !== undefined && String(v).trim() !== "") return String(v);
      }
    }
    return "";
  }

  async function handleImportFromGoogle() {
    setImporting(true);
    try {
      const res = await fetch("/api/admin/balisongs/import/google-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formUrl: googleSheetUrl }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        items?: Array<{
          title?: string;
          name: string;
          brandName?: string | null;
          approxPrice?: number | null;
          currency?: string;
          image_url?: string | null;
        }>;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok || !Array.isArray(data.items)) {
        alert(data?.error || "Import failed");
        return;
      }

      const items = data.items.map((it) => {
        const rawTitle = String(it.title ?? it.name ?? "").trim();
        const name = String(it.name ?? "").trim();
        // slug from the original title: keeps the same DB row on re-import
        const slug = rawTitle
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
        return {
          slug,
          name,
          brand_name: it.brandName || undefined,
          handle_type: "channel",
          pivot_type: null,
          materials: null,
          approx_price: it.approxPrice ?? null,
          currency: it.currency || "VND",
          status: "published",
          is_clone: false,
          image_urls: it.image_url ? [it.image_url] : [],
        };
      });

      if (items.length === 0) {
        alert("No items found in form.");
        return;
      }

      const impRes = await fetch("/api/admin/balisongs/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          brandName: "Google Form Import",
          replaceImages: true,
        }),
      });
      const impData = (await impRes.json().catch(() => null)) as {
        ok?: boolean;
        imported?: number;
        imagesStored?: number;
        imagesFallback?: number;
        error?: string;
      } | null;
      if (!impRes.ok || !impData?.ok) {
        alert(impData?.error || "Import failed");
        return;
      }
      const stored = impData.imagesStored ?? 0;
      const fallback = impData.imagesFallback ?? 0;
      const imgNote =
        stored + fallback > 0
          ? ` Images: ${stored} saved to storage${fallback ? `, ${fallback} fallback to source URL` : ""}.`
          : "";
      alert(`Imported ${impData.imported ?? items.length} balisongs.${imgNote}`);
      setShowGoogleImport(false);
      setGoogleSheetUrl("");
      router.refresh();
    } finally {
      setImporting(false);
    }
  }

  async function softDelete(entity: "brand" | "balisong", id: string) {
    await fetch("/api/admin/balisongs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "soft_delete", entity, id }),
    });
    router.refresh();
  }

  async function bulkDelete(entity: "brand" | "balisong", ids: string[]) {
    if (ids.length === 0) return;
    const label = entity === "balisong" ? "balisong" : "brand";
    const ok = window.confirm(
      `Delete ${ids.length} ${label}${ids.length > 1 ? "s" : ""}? This is a soft delete (hidden from catalog).`,
    );
    if (!ok) return;

    setBulkDeleting(true);
    try {
      const res = await fetch("/api/admin/balisongs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bulk_delete", entity, ids }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; deleted?: number; error?: string }
        | null;
      if (!res.ok || !data?.ok) {
        alert(data?.error || "Bulk delete failed");
        return;
      }
      if (entity === "balisong") setSelectedBalisongIds([]);
      else setSelectedBrandIds([]);
      setTableResetKey((k) => k + 1); // clear row selection in DataTable
      router.refresh();
    } finally {
      setBulkDeleting(false);
    }
  }

  const balisongCols: ColumnDef<AdminBalisongRow>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all rows"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
    },
    { accessorKey: "name", header: "Name" },
    { accessorKey: "brand_name", header: "Brand" },
    {
      accessorKey: "handle_type",
      header: "Handle",
      cell: ({ row }) => (
        <span className="capitalize">{row.original.handle_type}</span>
      ),
    },
    {
      accessorKey: "pivot_type",
      header: "Pivot",
      cell: ({ row }) => (
        <span className="capitalize">{row.original.pivot_type ?? "—"}</span>
      ),
    },
    {
      accessorKey: "is_clone",
      header: "Type",
      cell: ({ row }) =>
        row.original.is_clone ? (
          <Badge variant="danger">CLONE</Badge>
        ) : (
          <Badge variant="secondary">Auth</Badge>
        ),
    },
    {
      id: "actions",
      header: tCommon("actions"),
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <label
            title="Upload WebP image (max 5)"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md hover:bg-muted"
          >
            <ImageIcon className="h-3.5 w-3.5 text-steel" />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const webp = await compressImageToWebP(file);
                const fd = new FormData();
                fd.append("balisongId", row.original.id);
                fd.append("file", webp);
                await fetch("/api/admin/balisongs/images", {
                  method: "POST",
                  body: fd,
                });
                router.refresh();
              }}
            />
          </label>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditingBalisongId(row.original.id);
              setBrandId(row.original.brand_id);
              setBaliName(row.original.name);
              setBaliSlug(row.original.slug);
              setHandleType(row.original.handle_type);
              setPivotType(row.original.pivot_type ?? "");
              setDescEn(row.original.description_en ?? "");
              setDescVi(row.original.description_vi ?? "");
              setIsClone(row.original.is_clone);
              setBaliPrice(
                row.original.approx_price != null
                  ? String(row.original.approx_price)
                  : ""
              );
              setBaliCurrency(row.original.currency || "USD");
              setBaliMaterials(row.original.materials ?? "");
              setShowBalisongForm(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => softDelete("balisong", row.original.id)}
          >
            <Trash2 className="h-3.5 w-3.5 text-danger" />
          </Button>
        </div>
      ),
    },
  ];

  const brandCols: ColumnDef<AdminBrandRow>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all rows"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
    },
    { accessorKey: "name", header: "Name" },
    { accessorKey: "slug", header: "Slug" },
    {
      accessorKey: "website_url",
      header: "Website",
      cell: ({ row }) => row.original.website_url || "—",
    },
    {
      id: "actions",
      header: tCommon("actions"),
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditingBrandId(row.original.id);
              setBrandName(row.original.name);
              setBrandSlug(row.original.slug);
              setBrandWebsite(row.original.website_url || "");
              setShowBrandForm(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => softDelete("brand", row.original.id)}
          >
            <Trash2 className="h-3.5 w-3.5 text-danger" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="display-section text-foreground">{t("title")}</h1>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              window.location.href = "/api/admin/balisongs/csv";
            }}
          >
            <Download className="h-4 w-4" />
            CSV Export
          </Button>
          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-transparent px-3 text-xs font-medium hover:bg-muted">
            <Upload className="h-4 w-4" />
            CSV Import
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const csv = await file.text();
                await fetch("/api/admin/balisongs/csv", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ csv }),
                });
                router.refresh();
              }}
            />
          </label>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setShowBrandForm((v) => !v)}
          >
            <Plus className="h-4 w-4" />
            {t("newBrand")}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditingBalisongId(null);
              setBrandId((prev) => prev || brands[0]?.id || "");
              setBaliName("");
              setBaliSlug("");
              setHandleType("channel");
              setPivotType("");
              setDescEn("");
              setDescVi("");
              setStoreUrl("");
              setCreditText("");
              setBaliPrice("");
              setBaliCurrency("USD");
              setBaliMaterials("");
              setIsClone(false);
              setCloneOfText("");
              setSaveError("");
              setShowBalisongForm((v) => !v);
            }}
          >
            <Plus className="h-4 w-4" />
            {t("newBalisong")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowGoogleImport((v) => !v)}
            disabled={importing}
          >
            <Upload className="h-4 w-4" />
            {t("importFromGoogle")}
          </Button>
        </div>
      </div>

      {showGoogleImport && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("importFromGoogle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t("importFromGoogleHint")}
            </p>
            <div className="space-y-1">
              <Label>Google Form URL</Label>
              <Input
                value={googleSheetUrl}
                onChange={(e) => setGoogleSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/forms/d/e/.../viewform"
              />
            </div>
            <Button
              type="button"
              size="sm"
              disabled={importing || !googleSheetUrl.trim()}
              onClick={handleImportFromGoogle}
            >
              {importing ? "Importing…" : t("importFromGoogle")}
            </Button>
          </CardContent>
        </Card>
      )}

      {showBrandForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("newBrand")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveBrand} className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Name</Label>
                <Input
                  required
                  value={brandName}
                  onChange={(e) => {
                    setBrandName(e.target.value);
                    setBrandSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-+|-+$/g, "")
                    );
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label>Slug</Label>
                <Input
                  required
                  value={brandSlug}
                  onChange={(e) => setBrandSlug(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Website URL</Label>
                <Input
                  value={brandWebsite}
                  onChange={(e) => setBrandWebsite(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3 flex gap-2">
                <Button type="submit" size="sm" disabled={saving}>
                  {tCommon("save")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowBrandForm(false)}
                >
                  {tCommon("cancel")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {showBalisongForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("newBalisong")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveBalisong} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>Brand</Label>
                  <select
                    value={brandId}
                    onChange={(e) => setBrandId(e.target.value)}
                    className="select-field"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Name</Label>
                  <Input
                    required
                    value={baliName}
                    onChange={(e) => {
                      setBaliName(e.target.value);
                      setBaliSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-+|-+$/g, "")
                      );
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Slug</Label>
                  <Input
                    required
                    value={baliSlug}
                    onChange={(e) => setBaliSlug(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1">
                  <Label>Approx. Price</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={baliPrice}
                    onChange={(e) => setBaliPrice(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Currency</Label>
                  <Input
                    value={baliCurrency}
                    onChange={(e) => setBaliCurrency(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Materials</Label>
                  <Input
                    value={baliMaterials}
                    onChange={(e) => setBaliMaterials(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Handle Type</Label>
                  <select
                    value={handleType}
                    onChange={(e) => setHandleType(e.target.value as HandleType)}
                    className="select-field"
                  >
                    <option value="channel">channel</option>
                    <option value="sandwich">sandwich</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Pivot / Screw Type</Label>
                  <select
                    value={pivotType}
                    onChange={(e) =>
                      setPivotType(e.target.value as PivotType | "")
                    }
                    className="select-field"
                  >
                    <option value="">—</option>
                    <option value="bushing">bushing</option>
                    <option value="washer">washer</option>
                    <option value="bearing">bearing</option>
                    <option value="other">other</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Official Store URL</Label>
                  <Input
                    value={storeUrl}
                    onChange={(e) => setStoreUrl(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Source Credit</Label>
                  <Input
                    value={creditText}
                    onChange={(e) => setCreditText(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Description (EN)</Label>
                  <Textarea
                    rows={3}
                    value={descEn}
                    onChange={(e) => setDescEn(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Description (VI)</Label>
                  <Textarea
                    rows={3}
                    value={descVi}
                    onChange={(e) => setDescVi(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox
                    checked={isClone}
                    onCheckedChange={(v) => setIsClone(v === true)}
                  />
                  <span>Is Clone</span>
                </label>
                {isClone && (
                  <Input
                    placeholder="Clone of (original model)"
                    value={cloneOfText}
                    onChange={(e) => setCloneOfText(e.target.value)}
                    className="max-w-xs"
                  />
                )}
              </div>

              {saveError && (
                <p className="text-sm text-red-500">{saveError}</p>
              )}
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? "Saving…" : tCommon("save")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowBalisongForm(false)}
                >
                  {tCommon("cancel")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("balisongs")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
              tab === "balisongs"
                ? "bg-primary/10 text-steel"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("balisongsTab")} ({balisongs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("brands")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
              tab === "brands"
                ? "bg-primary/10 text-steel"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("brandsTab")} ({brands.length})
          </button>
        </div>

        {tab === "balisongs" ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={bulkDeleting || selectedBalisongIds.length === 0}
            onClick={() => bulkDelete("balisong", selectedBalisongIds)}
          >
            <Trash2 className="h-4 w-4 text-danger" />
            {bulkDeleting
              ? "Deleting..."
              : `Delete selected (${selectedBalisongIds.length})`}
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={bulkDeleting || selectedBrandIds.length === 0}
            onClick={() => bulkDelete("brand", selectedBrandIds)}
          >
            <Trash2 className="h-4 w-4 text-danger" />
            {bulkDeleting
              ? "Deleting..."
              : `Delete selected (${selectedBrandIds.length})`}
          </Button>
        )}
      </div>

      {tab === "balisongs" ? (
        <DataTable
          key={`balisongs-${tableResetKey}`}
          columns={balisongCols}
          data={balisongs}
          enableRowSelection
          getRowId={(row) => row.id}
          onSelectionChange={(rows) =>
            setSelectedBalisongIds(rows.map((r) => r.id))
          }
        />
      ) : (
        <DataTable
          key={`brands-${tableResetKey}`}
          columns={brandCols}
          data={brands}
          enableRowSelection
          getRowId={(row) => row.id}
          onSelectionChange={(rows) => setSelectedBrandIds(rows.map((r) => r.id))}
        />
      )}
    </div>
  );
}
