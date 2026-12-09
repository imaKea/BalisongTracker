"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Pencil } from "lucide-react";

export interface AdminListingRow {
  id: string;
  title: string;
  type: string;
  status: string;
  flagged_reason: string | null;
  created_at: string;
}

export function AdminMarketplaceClient({
  listings,
}: {
  listings: AdminListingRow[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<AdminListingRow | null>(null);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("active");
  const [saving, setSaving] = useState(false);

  async function runAction(id: string, action: "approve" | "hide" | "delete") {
    await fetch("/api/admin/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "listing", id, action }),
    });
    router.refresh();
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "listing",
          id: editing.id,
          action: "update",
          title,
          status,
        }),
      });
      if (res.ok) {
        setEditing(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: ColumnDef<AdminListingRow>[] = [
    { accessorKey: "title", header: "Title" },
    { accessorKey: "type", header: "Type" },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge
          variant={
            row.original.status === "active"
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
      accessorKey: "flagged_reason",
      header: "Flagged Reason",
      cell: ({ row }) => row.original.flagged_reason || "—",
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditing(row.original);
              setTitle(row.original.title);
              setStatus(row.original.status);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          {row.original.status !== "active" && (
            <Button
              type="button"
              size="sm"
              onClick={() => runAction(row.original.id, "approve")}
            >
              Approve
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => runAction(row.original.id, "hide")}
          >
            Hide
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={() => runAction(row.original.id, "delete")}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="display-section text-foreground">Manage Marketplace</h1>

      {editing && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Edit Listing</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveEdit} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Title</Label>
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="select-field"
                >
                  <option value="active">active</option>
                  <option value="pending">pending</option>
                  <option value="sold">sold</option>
                  <option value="expired">expired</option>
                  <option value="hidden">hidden</option>
                </select>
              </div>
              <div className="sm:col-span-2 flex gap-2">
                <Button type="submit" size="sm" disabled={saving}>
                  Save
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <DataTable columns={columns} data={listings} />
    </div>
  );
}
