"use client";

import { useRouter } from "@/i18n/navigation";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface AdminReportRow {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  status: "new" | "in_progress" | "resolved";
  created_at: string;
}

export function AdminReportsClient({ rows }: { rows: AdminReportRow[] }) {
  const router = useRouter();

  async function updateStatus(
    id: string,
    status: "in_progress" | "resolved"
  ) {
    await fetch("/api/admin/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    router.refresh();
  }

  const columns: ColumnDef<AdminReportRow>[] = [
    {
      accessorKey: "target_type",
      header: "Target",
      cell: ({ row }) => (
        <span className="text-xs font-mono">
          {row.original.target_type} ({row.original.target_id.slice(0, 8)})
        </span>
      ),
    },
    { accessorKey: "reason", header: "Reason" },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge
          variant={
            row.original.status === "new"
              ? "danger"
              : row.original.status === "in_progress"
                ? "warning"
                : "default"
          }
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex gap-1">
          {row.original.status === "new" && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => updateStatus(row.original.id, "in_progress")}
            >
              In Progress
            </Button>
          )}
          {row.original.status !== "resolved" && (
            <Button
              type="button"
              size="sm"
              onClick={() => updateStatus(row.original.id, "resolved")}
            >
              Resolve
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="display-section text-foreground">Reports Queue</h1>
      <DataTable columns={columns} data={rows} />
    </div>
  );
}
