"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Undo2 } from "lucide-react";

export interface ImportBatchRow {
  id: string;
  source_type: string;
  tab_names: string[];
  created_count: number;
  updated_count: number;
  skipped_count: number;
  created_at: string;
  reverted_at: string | null;
}

export function ImportHistoryClient({ batches }: { batches: ImportBatchRow[] }) {
  const router = useRouter();
  const [undoId, setUndoId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirmUndo() {
    if (!undoId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/tricks/import/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId: undoId }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
      setUndoId(null);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="display-section text-foreground">Import History</h1>
      {batches.length === 0 ? (
        <Card>
          <CardContent className="py-8 pt-8 text-center text-sm text-muted-foreground">
            No imports yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {batches.map((b) => (
            <Card key={b.id}>
              <CardContent className="p-4 pt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{b.source_type}</Badge>
                    <span className="text-sm font-medium">
                      {b.tab_names.join(", ") || "—"}
                    </span>
                    {b.reverted_at && <Badge variant="warning">Reverted</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    +{b.created_count} created • {b.updated_count} updated •{" "}
                    {b.skipped_count} skipped •{" "}
                    {new Date(b.created_at).toLocaleString()}
                  </p>
                </div>
                {!b.reverted_at && (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => setUndoId(b.id)}
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Undo
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(undoId)}
        onOpenChange={(o) => !o && setUndoId(null)}
        title="Undo this import?"
        description="This will soft-delete tricks created by this batch and restore previous values of updated tricks."
        destructive
        loading={busy}
        onConfirm={confirmUndo}
      />
    </div>
  );
}
