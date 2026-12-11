"use client";

import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  defaultCategoryForTab,
  type TargetField,
} from "@/lib/import/mapper";
import {
  validateAndPreviewRows,
  type ExistingTrickRef,
  type ImportOptions,
  type PreviewRow,
} from "@/lib/import/validator";
import { fillDownMergedColumn } from "@/lib/import/parser";
import type { TrickCategoryKey } from "@/types/database";
import { Download, ArrowLeft, Undo2 } from "lucide-react";

interface FetchedTab {
  tabName: string;
  matrix: string[][];
  headerRowIndex: number;
  headers: string[];
  suggestedMapping: Record<number, TargetField>;
}

const TARGET_FIELDS: { value: TargetField; label: string }[] = [
  { value: "ignore", label: "— Ignore —" },
  { value: "name_en", label: "name_en (Name EN)" },
  { value: "name_vi", label: "name_vi (Name VI)" },
  { value: "category", label: "category" },
  { value: "description_en", label: "description_en" },
  { value: "description_vi", label: "description_vi" },
  { value: "video_url", label: "video_url (YouTube)" },
  { value: "video_credit", label: "video_credit" },
  { value: "image_url", label: "image_url (Image Link)" },
  { value: "prerequisites", label: "prerequisites" },
  { value: "related", label: "related" },
  { value: "sort_order", label: "sort_order" },
  { value: "external_id", label: "external_id" },
];

export function TrickImportClient({
  defaultSheetId,
  existingTricks,
}: {
  defaultSheetId: string;
  existingTricks: ExistingTrickRef[];
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [sourceMode, setSourceMode] = useState<"google_sheet" | "file" | "paste">("google_sheet");
  const [sheetUrlOrId, setSheetUrlOrId] = useState(defaultSheetId);
  const [tabsInput, setTabsInput] = useState("Beginner, Advanced");
  const [pastedText, setPastedText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [fetchedSheetId, setFetchedSheetId] = useState<string | null>(null);
  const [tabs, setTabs] = useState<FetchedTab[]>([]);
  const [mappings, setMappings] = useState<Record<string, Record<number, TargetField>>>({});
  const [tabCategories, setTabCategories] = useState<Record<string, TrickCategoryKey | "">>({});
  const [fillDownCategory, setFillDownCategory] = useState(true);

  const [options, setOptions] = useState<ImportOptions>({
    mode: "update_non_empty",
    resultStatus: "published",
    copyMissingTranslation: false,
    sortOrderMode: "sheet",
    autoCreateMissingPrereqs: false,
  });

  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [result, setResult] = useState<{
    batchId: string;
    createdCount: number;
    updatedCount: number;
    skippedCount: number;
  } | null>(null);

  function downloadTemplate() {
    const csv =
      "name_en,name_vi,category,description_en,description_vi,video_url,video_credit,prerequisites\n" +
      '"Basic Open","Mở cơ bản","basic","Hold safe handle...","Cầm tay an toàn...","https://www.youtube.com/watch?v=dQw4w9WgXcQ","Creator",""\n';
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "balisong-tricks-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleFetchSource(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      let res: Response;
      if (sourceMode === "file") {
        if (!file) throw new Error("Please select a .csv or .xlsx file");
        const fd = new FormData();
        fd.append("file", file);
        res = await fetch("/api/admin/tricks/import/fetch", {
          method: "POST",
          body: fd,
        });
      } else if (sourceMode === "paste") {
        res = await fetch("/api/admin/tricks/import/fetch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sourceType: "paste", pastedText }),
        });
      } else {
        const tabList = tabsInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        res = await fetch("/api/admin/tricks/import/fetch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sourceType: "google_sheet",
            sheetUrlOrId,
            tabs: tabList,
            discoverTabs: true,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load source");
      }

      const loadedTabs = (data.tabs ?? []) as FetchedTab[];
      setFetchedSheetId(data.sheetId ?? null);
      setTabs(loadedTabs);

      const nextMappings: Record<string, Record<number, TargetField>> = {};
      const nextCats: Record<string, TrickCategoryKey | ""> = {};
      for (const tab of loadedTabs) {
        nextMappings[tab.tabName] = tab.suggestedMapping;
        nextCats[tab.tabName] = defaultCategoryForTab(tab.tabName) ?? "";
      }
      setMappings(nextMappings);
      setTabCategories(nextCats);
      setStep(2);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load source");
    } finally {
      setLoading(false);
    }
  }

  function buildPreview() {
    const allPreview: PreviewRow[] = [];
    for (const tab of tabs) {
      const mapping = mappings[tab.tabName] ?? {};
      let dataRows = tab.matrix.slice(tab.headerRowIndex + 1);
      if (fillDownCategory) {
        const catCol = Object.entries(mapping).find(([, v]) => v === "category");
        if (catCol) {
          dataRows = fillDownMergedColumn(dataRows, Number(catCol[0]));
        }
      }

      const rows = validateAndPreviewRows({
        rows: dataRows,
        tabName: tab.tabName,
        mapping,
        tabCategoryOverride: (tabCategories[tab.tabName] || null) as TrickCategoryKey | null,
        customCategoryMap: {},
        existingTricks,
        options,
      });
      allPreview.push(...rows);
    }
    setPreviewRows(allPreview);
    setStep(3);
  }

  async function handleExecuteImport() {
    setErrorMsg(null);
    setLoading(true);
    try {
      if (fetchedSheetId) {
        for (const tab of tabs) {
          await fetch("/api/admin/tricks/import/presets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sheetId: fetchedSheetId,
              tabName: tab.tabName,
              mapping: mappings[tab.tabName],
              categoryOverride: tabCategories[tab.tabName] || null,
            }),
          });
        }
      }

      const res = await fetch("/api/admin/tricks/import/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceType: sourceMode,
          sheetId: fetchedSheetId,
          tabNames: tabs.map((t) => t.tabName),
          options,
          rows: previewRows,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Import failed");
      }
      setResult(data);
      setStep(4);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Import failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleUndo() {
    if (!result?.batchId) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/tricks/import/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId: result.batchId }),
      });
      if (res.ok) {
        setStep(1);
        setResult(null);
      }
    } finally {
      setLoading(false);
    }
  }

  const counts = {
    new: previewRows.filter((r) => r.status === "new").length,
    update: previewRows.filter((r) => r.status === "update").length,
    skipped: previewRows.filter((r) => r.status === "skipped").length,
    error: previewRows.filter((r) => r.status === "error").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/tricks">
              <ArrowLeft className="h-4 w-4" />
              Tricks
            </Link>
          </Button>
          <h1 className="display-section text-foreground">Import Tricks from Google Sheet</h1>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
            <Download className="h-4 w-4" />
            Download Template
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href="/admin/tricks/import/history">Import History</Link>
          </Button>
        </div>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-4 gap-2 text-center text-xs font-medium">
        {["1. Source", "2. Map", "3. Preview", "4. Result"].map((label, idx) => {
          const active = step === idx + 1;
          return (
            <div
              key={label}
              className={`rounded-full border px-3 py-2 ${
                active
                  ? "border-primary bg-primary text-on-primary"
                  : "border-outline bg-card text-muted-foreground"
              }`}
            >
              {label}
            </div>
          );
        })}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {errorMsg}
        </div>
      )}

      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Step 1: Choose Source</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["google_sheet", "Google Sheet URL / ID"],
                  ["file", "Upload .CSV / .XLSX"],
                  ["paste", "Paste from Sheet"],
                ] as const
              ).map(([m, label]) => (
                <Button
                  key={m}
                  type="button"
                  size="sm"
                  variant={sourceMode === m ? "default" : "outline"}
                  onClick={() => setSourceMode(m)}
                >
                  {label}
                </Button>
              ))}
            </div>

            <form onSubmit={handleFetchSource} className="space-y-4">
              {sourceMode === "google_sheet" && (
                <>
                  <div className="space-y-1.5">
                    <Label>Google Sheet URL or ID</Label>
                    <Input
                      required
                      value={sheetUrlOrId}
                      onChange={(e) => setSheetUrlOrId(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tab names (comma-separated)</Label>
                    <Input
                      value={tabsInput}
                      onChange={(e) => setTabsInput(e.target.value)}
                    />
                  </div>
                </>
              )}

              {sourceMode === "file" && (
                <div className="space-y-1.5">
                  <Label>Select .csv or .xlsx file</Label>
                  <Input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </div>
              )}

              {sourceMode === "paste" && (
                <div className="space-y-1.5">
                  <Label>Paste tab-separated rows</Label>
                  <Textarea
                    rows={6}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                  />
                </div>
              )}

              <Button type="submit" disabled={loading}>
                {loading ? "Loading..." : "Next: Map Columns"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <div className="space-y-4">
          {tabs.map((tab) => (
            <Card key={tab.tabName}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle className="text-base">Tab: {tab.tabName}</CardTitle>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">Tab Category:</span>
                    <select
                      value={tabCategories[tab.tabName] ?? ""}
                      onChange={(e) =>
                        setTabCategories((prev) => ({
                          ...prev,
                          [tab.tabName]: e.target.value as TrickCategoryKey | "",
                        }))
                      }
                      className="select-field"
                    >
                      <option value="">Use sheet column</option>
                      <option value="basic">Basic</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                      <option value="tech">Tech</option>
                    </select>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {tab.headers.map((h, idx) => (
                  <div key={idx} className="space-y-1">
                    <Label className="text-xs truncate block">
                      Col {idx + 1}: {h || "(empty)"}
                    </Label>
                    <select
                      value={mappings[tab.tabName]?.[idx] ?? "ignore"}
                      onChange={(e) =>
                        setMappings((prev) => ({
                          ...prev,
                          [tab.tabName]: {
                            ...(prev[tab.tabName] ?? {}),
                            [idx]: e.target.value as TargetField,
                          },
                        }))
                      }
                      className="select-field h-9 text-xs"
                    >
                      {TARGET_FIELDS.map((tf) => (
                        <option key={tf.value} value={tf.value}>
                          {tf.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}

          <Card>
            <CardContent className="p-4 pt-4 flex flex-wrap items-center gap-4 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={fillDownCategory}
                  onCheckedChange={(v) => setFillDownCategory(v === true)}
                />
                <span>Fill-down merged category cells</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={options.copyMissingTranslation}
                  onCheckedChange={(v) =>
                    setOptions((o) => ({ ...o, copyMissingTranslation: v === true }))
                  }
                />
                <span>Copy missing EN/VI translation</span>
              </label>
            </CardContent>
          </Card>

          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button type="button" onClick={buildPreview}>
              Next: Preview
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge>New: {counts.new}</Badge>
            <Badge variant="secondary">Update: {counts.update}</Badge>
            <Badge variant="warning">Skipped: {counts.skipped}</Badge>
            <Badge variant="danger">Errors: {counts.error}</Badge>
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto rounded-xl border border-outline bg-card p-3">
            {previewRows.map((row, idx) => (
              <div
                key={`${row.tabName}-${row.rowNumber}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 last:border-0 text-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Checkbox
                    checked={row.included}
                    disabled={row.status === "error"}
                    onCheckedChange={(v) =>
                      setPreviewRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, included: v === true } : r
                        )
                      )
                    }
                  />
                  <Badge variant="secondary">{row.tabName} #{row.rowNumber}</Badge>
                  <span className="font-medium truncate">{row.nameEn || "(no name)"}</span>
                  {row.category && <Badge>{row.category}</Badge>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      row.status === "error"
                        ? "danger"
                        : row.status === "new"
                          ? "default"
                          : "secondary"
                    }
                  >
                    {row.status}
                  </Badge>
                  {row.errors.length > 0 && (
                    <span className="text-xs text-danger">{row.errors[0]}</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setStep(2)}>
              Back
            </Button>
            <Button type="button" disabled={loading} onClick={handleExecuteImport}>
              {loading ? "Importing..." : "Run Import"}
            </Button>
          </div>
        </div>
      )}

      {step === 4 && result && (
        <Card>
          <CardHeader>
            <CardTitle>Import Complete</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Created: <strong>{result.createdCount}</strong> • Updated:{" "}
              <strong>{result.updatedCount}</strong> • Skipped:{" "}
              <strong>{result.skippedCount}</strong>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href="/admin/tricks">View Tricks Queue</Link>
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={loading}
                onClick={handleUndo}
              >
                <Undo2 className="h-4 w-4" />
                Undo this import
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
