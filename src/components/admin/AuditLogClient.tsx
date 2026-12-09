"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export interface AuditRow {
  id: string;
  action: string;
  target_table: string;
  target_id: string | null;
  reason: string | null;
  created_at: string;
  actor_name: string | null;
}

export function AuditLogClient({ rows }: { rows: AuditRow[] }) {
  const t = useTranslations("admin.audit");
  const router = useRouter();
  const [days, setDays] = useState(90);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [purging, setPurging] = useState(false);

  const columns: ColumnDef<AuditRow>[] = [
    {
      accessorKey: "created_at",
      header: "When",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {new Date(row.original.created_at).toLocaleString()}
        </span>
      ),
    },
    {
      accessorKey: "actor_name",
      header: "Actor",
      cell: ({ row }) => row.original.actor_name || "System",
    },
    {
      accessorKey: "action",
      header: "Action",
      cell: ({ row }) => (
        <span className="font-mono text-xs text-steel">
          {row.original.action}
        </span>
      ),
    },
    {
      accessorKey: "target_table",
      header: "Target",
      cell: ({ row }) => (
        <span className="text-xs">
          {row.original.target_table}
          {row.original.target_id ? ` (${row.original.target_id.slice(0, 8)})` : ""}
        </span>
      ),
    },
    {
      accessorKey: "reason",
      header: "Reason",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.reason || "—"}
        </span>
      ),
    },
  ];

  async function handlePurge() {
    setPurging(true);
    try {
      const res = await fetch("/api/admin/audit/purge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ olderThanDays: days }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setPurging(false);
      setConfirmOpen(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="display-section text-foreground">{t("title")}</h1>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{t("purgeLabel")}:</span>
          <Input
            type="number"
            min={1}
            max={3650}
            value={days}
            onChange={(e) => setDays(Number(e.target.value) || 90)}
            className="w-20 h-9"
          />
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setConfirmOpen(true)}
          >
            {t("purgeButton")}
          </Button>
        </div>
      </div>

      <DataTable columns={columns} data={rows} />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t("purgeButton")}
        description={`Delete audit log entries older than ${days} days?`}
        destructive
        loading={purging}
        onConfirm={handlePurge}
      />
    </div>
  );
}
