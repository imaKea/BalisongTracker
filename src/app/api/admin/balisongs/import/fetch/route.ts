import { NextResponse } from "next/server";
import { requireAdminOnly } from "@/lib/auth/admin-guard";
import {
  detectHeaderRowIndex,
  parseCsvMatrix,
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
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out=csv&sheet=${encodeURIComponent(tabName)}`;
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
    const body = await request.json();

    if (body?.sourceType === "google_sheet") {
      const sheetId = extractGoogleSheetId(String(body?.sheetUrlOrId || ""));
      if (!sheetId) {
        return NextResponse.json(
          { error: "Invalid Google Sheet URL or ID (only docs.google.com allowed)" },
          { status: 400 }
        );
      }

      const tabNames: string[] = Array.isArray(body?.tabs)
        ? body.tabs.map((t: unknown) => String(t).trim()).filter(Boolean)
        : ["Responses"];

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
    }

    return NextResponse.json({ error: "Unsupported sourceType" }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch sheet";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
