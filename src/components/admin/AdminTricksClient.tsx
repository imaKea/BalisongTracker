"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, Link } from "@/i18n/navigation";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import type { TrickCategoryKey } from "@/types/database";
import type { TrickCategoryInfo } from "@/components/tricks/TrickLibraryClient";
import { Plus, Pencil } from "lucide-react";

export interface AdminTrickRow {
  id: string;
  slug: string;
  name_en: string;
  name_vi: string;
  category: TrickCategoryKey;
  description_en: string;
  description_vi: string;
  youtube_url: string | null;
  video_url?: string | null;
  video_platform?: string | null;
  video_embed_url?: string | null;
  video_credit_name: string | null;
  video_credit_url: string | null;
  sort_order: number;
  status: "published" | "pending" | "rejected" | "hidden";
}

export function AdminTricksClient({
  tricks,
  categories,
  isAdmin,
}: {
  tricks: AdminTrickRow[];
  categories: TrickCategoryInfo[];
  isAdmin: boolean;
}) {
  const t = useTranslations("admin.tricks");
  const tCommon = useTranslations("common");
  const router = useRouter();

  const [tab, setTab] = useState<"all" | "pending" | "categories">("all");
  const [selected, setSelected] = useState<AdminTrickRow[]>([]);
  const [editing, setEditing] = useState<AdminTrickRow | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [nameEn, setNameEn] = useState("");
  const [nameVi, setNameVi] = useState("");
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState<TrickCategoryKey>("basic");
  const [sortOrder, setSortOrder] = useState(0);
  const [status, setStatus] = useState<AdminTrickRow["status"]>("published");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [descriptionVi, setDescriptionVi] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [creditName, setCreditName] = useState("");
  const [creditUrl, setCreditUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const [rejectReasonMap, setRejectReasonMap] = useState<Record<string, string>>({});
  const [bulkRejectReason, setBulkRejectReason] = useState("");

  function openNew() {
    setEditing(null);
    setNameEn("");
    setNameVi("");
    setSlug("");
    setCategory("basic");
    setSortOrder(0);
    setStatus("published");
    setDescriptionEn("");
    setDescriptionVi("");
    setVideoUrl("");
    setCreditName("");
    setCreditUrl("");
    setShowForm(true);
  }

  function openEdit(row: AdminTrickRow) {
    setEditing(row);
    setNameEn(row.name_en);
    setNameVi(row.name_vi);
    setSlug(row.slug);
    setCategory(row.category);
    setSortOrder(row.sort_order);
    setStatus(row.status);
    setDescriptionEn(row.description_en || "");
    setDescriptionVi(row.description_vi || "");
    setVideoUrl(row.video_url || row.youtube_url || "");
    setCreditName(row.video_credit_name || "");
    setCreditUrl(row.video_credit_url || "");
    setShowForm(true);
  }

  async function handleSaveTrick(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/tricks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing?.id,
          nameEn,
          nameVi,
          slug,
          category,
          sortOrder: Number(sortOrder) || 0,
          status,
          descriptionEn,
          descriptionVi,
          youtubeUrl: videoUrl,
          videoUrl,
          videoCreditName: creditName,
          videoCreditUrl: creditUrl,
        }),
      });
      if (res.ok) {
        setShowForm(false);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function runBulk(action: "bulk_publish" | "bulk_hide" | "bulk_delete") {
    if (selected.length === 0) return;
    await fetch("/api/admin/tricks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ids: selected.map((s) => s.id) }),
    });
    router.refresh();
  }

  async function handleReview(id: string, action: "approve" | "reject") {
    await fetch("/api/admin/tricks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        id,
        reason: rejectReasonMap[id] || "",
      }),
    });
    router.refresh();
  }

  async function handleSaveCategory(cat: TrickCategoryInfo, descEn: string, descVi: string) {
    await fetch("/api/admin/tricks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_category",
        key: cat.key,
        descriptionEn: descEn,
        descriptionVi: descVi,
      }),
    });
    router.refresh();
  }

  const pendingTricks = tricks.filter((tr) => tr.status === "pending");

  const columns: ColumnDef<AdminTrickRow>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(v === true)}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(v) => row.toggleSelected(v === true)}
        />
      ),
      enableSorting: false,
    },
    { accessorKey: "name_en", header: "Name (EN)" },
    { accessorKey: "name_vi", header: "Name (VI)" },
    {
      accessorKey: "category",
      header: "Category",
      cell: ({ row }) => (
        <Badge variant="secondary" className="uppercase">
          {row.original.category}
        </Badge>
      ),
    },
    { accessorKey: "sort_order", header: "Order" },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge
          variant={
            row.original.status === "published"
              ? "default"
              : row.original.status === "pending"
                ? "warning"
                : "secondary"
          }
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: tCommon("actions"),
      cell: ({ row }) => (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => openEdit(row.original)}
        >
          <Pencil className="h-3.5 w-3.5" />
          {tCommon("edit")}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="display-section text-foreground">{t("title")}</h1>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <Button asChild type="button" size="sm" variant="secondary">
              <Link href="/admin/tricks/import">Import from Google Sheet</Link>
            </Button>
          )}
          <Button type="button" size="sm" onClick={openNew}>
            <Plus className="h-4 w-4" />
            {t("newTrick")}
          </Button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-border pb-2">
        <button
          type="button"
          onClick={() => setTab("all")}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
            tab === "all"
              ? "bg-primary/10 text-steel"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          All ({tricks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("pending")}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
            tab === "pending"
              ? "bg-primary/10 text-steel"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {t("pendingQueue")} ({pendingTricks.length})
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab("categories")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
              tab === "categories"
                ? "bg-primary/10 text-steel"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("categories")}
          </button>
        )}
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {editing ? `Edit: ${editing.name_en}` : t("newTrick")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveTrick} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Name (EN)</Label>
                  <Input
                    required
                    value={nameEn}
                    onChange={(e) => {
                      setNameEn(e.target.value);
                      if (!editing) {
                        setSlug(
                          e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/^-+|-+$/g, "")
                        );
                      }
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Name (VI)</Label>
                  <Input
                    required
                    value={nameVi}
                    onChange={(e) => setNameVi(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Slug</Label>
                  <Input
                    required
                    pattern="[a-z0-9\-]+"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as TrickCategoryKey)
                    }
                    className="select-field"
                  >
                    <option value="basic">Basic</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                    <option value="tech">Tech</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Sort Order</Label>
                  <Input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as AdminTrickRow["status"])
                    }
                    className="select-field"
                  >
                    <option value="published">published</option>
                    <option value="pending">pending</option>
                    <option value="hidden">hidden</option>
                    <option value="rejected">rejected</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Description (EN)</Label>
                  <Textarea
                    rows={3}
                    value={descriptionEn}
                    onChange={(e) => setDescriptionEn(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Description (VI)</Label>
                  <Textarea
                    rows={3}
                    value={descriptionVi}
                    onChange={(e) => setDescriptionVi(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Video URL (YouTube / Instagram / TikTok / Facebook / X)</Label>
                  <Input
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Credit Name</Label>
                  <Input
                    value={creditName}
                    onChange={(e) => setCreditName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Credit URL</Label>
                  <Input
                    value={creditUrl}
                    onChange={(e) => setCreditUrl(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={saving}>
                  {saving ? tCommon("saving") : tCommon("save")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  {tCommon("cancel")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === "all" && (
        <div className="space-y-3">
          {selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-steel/30 bg-primary/5 px-3 py-2">
              <span className="text-xs font-medium">
                {selected.length} selected:
              </span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => runBulk("bulk_publish")}
              >
                {t("bulkPublish")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => runBulk("bulk_hide")}
              >
                {t("bulkHide")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => runBulk("bulk_delete")}
              >
                {t("bulkDelete")}
              </Button>
            </div>
          )}

          <DataTable
            columns={columns}
            data={tricks}
            enableRowSelection
            getRowId={(r) => r.id}
            onSelectionChange={setSelected}
          />
        </div>
      )}

      {tab === "pending" && (
        <div className="space-y-3">
          {pendingTricks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-outline bg-card p-3">
              <Button
                type="button"
                size="sm"
                onClick={async () => {
                  await fetch("/api/admin/tricks", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "bulk_approve",
                      ids: pendingTricks.map((p) => p.id),
                    }),
                  });
                  router.refresh();
                }}
              >
                Approve All ({pendingTricks.length})
              </Button>
              <Input
                placeholder="Shared rejection reason..."
                value={bulkRejectReason}
                onChange={(e) => setBulkRejectReason(e.target.value)}
                className="max-w-xs h-8 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={async () => {
                  await fetch("/api/admin/tricks", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "bulk_reject",
                      ids: pendingTricks.map((p) => p.id),
                      reason: bulkRejectReason,
                    }),
                  });
                  setBulkRejectReason("");
                  router.refresh();
                }}
              >
                Reject All ({pendingTricks.length})
              </Button>
            </div>
          )}
          {pendingTricks.length === 0 ? (
            <Card>
              <CardContent className="py-8 pt-8 text-center text-sm text-muted-foreground">
                No pending trick suggestions.
              </CardContent>
            </Card>
          ) : (
            pendingTricks.map((tr) => (
              <Card key={tr.id}>
                <CardContent className="p-4 pt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Badge variant="secondary" className="uppercase mr-2">
                        {tr.category}
                      </Badge>
                      <span className="font-semibold">{tr.name_en}</span>
                      <span className="text-muted-foreground">
                        {" "}
                        / {tr.name_vi}
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(tr)}
                    >
                      {tCommon("edit")}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleReview(tr.id, "approve")}
                    >
                      {t("approve")}
                    </Button>
                    <Input
                      placeholder={t("rejectReason")}
                      value={rejectReasonMap[tr.id] || ""}
                      onChange={(e) =>
                        setRejectReasonMap((prev) => ({
                          ...prev,
                          [tr.id]: e.target.value,
                        }))
                      }
                      className="max-w-xs h-8 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => handleReview(tr.id, "reject")}
                    >
                      {t("reject")}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "categories" && isAdmin && (
        <div className="grid gap-4 sm:grid-cols-2">
          {categories.map((cat) => (
            <CategoryEditorCard
              key={cat.key}
              cat={cat}
              onSave={handleSaveCategory}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CategoryEditorCard({
  cat,
  onSave,
}: {
  cat: TrickCategoryInfo;
  onSave: (cat: TrickCategoryInfo, descEn: string, descVi: string) => Promise<void>;
}) {
  const [descEn, setDescEn] = useState(cat.description_en);
  const [descVi, setDescVi] = useState(cat.description_vi);
  const [saving, setSaving] = useState(false);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base uppercase">{cat.key}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1">
          <Label className="text-xs">Description (EN)</Label>
          <Textarea
            rows={2}
            value={descEn}
            onChange={(e) => setDescEn(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Description (VI)</Label>
          <Textarea
            rows={2}
            value={descVi}
            onChange={(e) => setDescVi(e.target.value)}
          />
        </div>
        <Button
          type="button"
          size="sm"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            await onSave(cat, descEn, descVi);
            setSaving(false);
          }}
        >
          Save
        </Button>
      </CardContent>
    </Card>
  );
}
