import { NextResponse } from "next/server";
import { requireAdminOnly } from "@/lib/auth/admin-guard";
import {
  detectHeaderRowIndex,
  parseCsvMatrix,
  parseTsvMatrix,
} from "@/lib/import/parser";
import { autoMapHeaders } from "@/lib/import/mapper";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 2000;

function extractGoogleSheetId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{20,60}$/.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(
    /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,60})(?:[/?#].*)?$/
  );
  return match ? match[1] : null;
}

async function fetchTabCsv(sheetId: string, tabName: string) {
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
    });

    if (res.status === 429) {
      throw new Error("Google rate-limited, try again later");
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        "Sheet is private (change sharing to Anyone with the link: Viewer)"
      );
    }
    if (res.status === 404) {
      throw new Error(`Tab "${tabName}" not found`);
    }
    if (!res.ok) {
      throw new Error(`Failed to fetch tab "${tabName}" (${res.status})`);
    }

    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("text/html")) {
      throw new Error(
        "Sheet is private (change sharing to Anyone with the link: Viewer)"
      );
    }

    const text = await res.text();
    if (Buffer.byteLength(text, "utf8") > MAX_BYTES) {
      throw new Error("Response exceeds 5 MB limit");
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: Request) {
  const guard = await requireAdminOnly();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Missing file" }, { status: 400 });
      }
      if (file.size > MAX_BYTES) {
        return NextResponse.json({ error: "File exceeds 5 MB" }, { status: 400 });
      }

      const name = file.name.toLowerCase();
      const tabs: {
        tabName: string;
        matrix: string[][];
        headerRowIndex: number;
        headers: string[];
        suggestedMapping: ReturnType<typeof autoMapHeaders>;
      }[] = [];

      if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
        const XLSX = await import("xlsx");
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array" });
        for (const sheetName of wb.SheetNames) {
          const ws = wb.Sheets[sheetName];
          const matrix = XLSX.utils.sheet_to_json<string[]>(ws, {
            header: 1,
            defval: "",
            raw: false,
          });
          if (matrix.length === 0) continue;
          const trimmed = matrix.slice(0, MAX_ROWS + 1);
          const headerIdx = detectHeaderRowIndex(trimmed);
          const headers = trimmed[headerIdx] ?? [];
          tabs.push({
            tabName: sheetName,
            matrix: trimmed,
            headerRowIndex: headerIdx,
            headers,
            suggestedMapping: autoMapHeaders(headers),
          });
        }
      } else {
        const text = await file.text();
        const matrix = parseCsvMatrix(text).slice(0, MAX_ROWS + 1);
        const headerIdx = detectHeaderRowIndex(matrix);
        const headers = matrix[headerIdx] ?? [];
        tabs.push({
          tabName: file.name,
          matrix,
          headerRowIndex: headerIdx,
          headers,
          suggestedMapping: autoMapHeaders(headers),
        });
      }

      return NextResponse.json({ ok: true, sourceType: "file", tabs });
    }

    const body = await request.json();

    if (body?.sourceType === "paste") {
      const matrix = parseTsvMatrix(String(body.pastedText || "")).slice(
        0,
        MAX_ROWS + 1
      );
      if (matrix.length === 0) {
        return NextResponse.json({ error: "Empty pasted data" }, { status: 400 });
      }
      const headerIdx = detectHeaderRowIndex(matrix);
      const headers = matrix[headerIdx] ?? [];
      return NextResponse.json({
        ok: true,
        sourceType: "paste",
        tabs: [
          {
            tabName: "Pasted",
            matrix,
            headerRowIndex: headerIdx,
            headers,
            suggestedMapping: autoMapHeaders(headers),
          },
        ],
      });
    }

    // Google Sheet
    const sheetId = extractGoogleSheetId(String(body?.sheetUrlOrId || ""));
    if (!sheetId) {
      return NextResponse.json(
        { error: "Invalid Google Sheet URL or ID (only docs.google.com allowed)" },
        { status: 400 }
      );
    }

    let tabNames: string[] = Array.isArray(body?.tabs)
      ? body.tabs.map((t: unknown) => String(t).trim()).filter(Boolean)
      : ["Beginner", "Advanced"];

    // Optional Google Sheets API v4 tab discovery
    const apiKey = process.env.GOOGLE_SHEETS_API_KEY;
    if (body?.discoverTabs && apiKey) {
      const metaRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=sheets.properties.title&key=${apiKey}`
      );
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as {
          sheets?: { properties?: { title?: string } }[];
        };
        const discovered = (meta.sheets ?? [])
          .map((s) => s.properties?.title)
          .filter((t): t is string => Boolean(t));
        if (discovered.length > 0) tabNames = discovered;
      }
    }

    const tabs = [];
    for (const tabName of tabNames) {
      const csv = await fetchTabCsv(sheetId, tabName);
      const matrix = parseCsvMatrix(csv).slice(0, MAX_ROWS + 1);
      if (matrix.length === 0) {
        throw new Error(`Empty tab "${tabName}"`);
      }
      const headerIdx = detectHeaderRowIndex(matrix);
      const headers = matrix[headerIdx] ?? [];
      tabs.push({
        tabName,
        matrix,
        headerRowIndex: headerIdx,
        headers,
        suggestedMapping: autoMapHeaders(headers),
      });
    }

    return NextResponse.json({
      ok: true,
      sourceType: "google_sheet",
      sheetId,
      tabs,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch sheet";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
