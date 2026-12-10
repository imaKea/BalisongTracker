import { NextResponse } from "next/server";
import { requireAdminOrMod } from "@/lib/auth/admin-guard";

type FormQuestion = {
  title: string;
  entryId: number;
  imageUrl: string | null;
};

type ParsedProduct = {
  name: string;
  brandName: string | null;
  approxPrice: number | null;
  currency: string;
};

function parseProduct(rawTitle: string): ParsedProduct {
  const title = String(rawTitle ?? "").trim();
  let core = title;
  let approxPrice: number | null = null;
  let currency = "VND";

  // "CYGNUS hãng apocalypse - 1028k" -> price 1028000 VND
  const priceMatch = core.match(
    /[-–]\s*([0-9][0-9.,]*)\s*(k|tr|m|usd|\$)?\s*$/i,
  );
  if (priceMatch) {
    core = core.slice(0, priceMatch.index).trim();
    const n = Number(priceMatch[1].replace(/\./g, "").replace(/,/g, ""));
    if (Number.isFinite(n)) {
      const suffix = (priceMatch[2] ?? "k").toLowerCase();
      if (suffix === "tr" || suffix === "m") {
        approxPrice = n * 1_000_000;
      } else if (suffix === "usd" || suffix === "$") {
        approxPrice = n;
        currency = "USD";
      } else {
        approxPrice = n * 1000;
      }
    }
  }

  let name = core;
  let brandName: string | null = null;
  const brandMatch = core.match(/^([\s\S]*?)\s+h[aã]ng\s+([\s\S]+)$/i);
  if (brandMatch) {
    name = brandMatch[1].replace(/[-–\s]+$/, "").trim();
    brandName = brandMatch[2].trim();
  }

  return { name: name || core, brandName, approxPrice, currency };
}

function extractFormId(input: string): string | null {
  const trimmed = input.trim();
  // raw id
  if (/^[a-zA-Z0-9_-]{20,120}$/.test(trimmed) && !trimmed.startsWith("http")) {
    return trimmed;
  }
  // /e/<FORM_ID>/viewform or /d/e/<FORM_ID>/...
  const m = trimmed.match(/\/forms\/d\/e\/([a-zA-Z0-9_-]{20,200})/);
  return m ? m[1] : null;
}

function walkQuestions(node: unknown, out: unknown[][]) {
  if (!Array.isArray(node)) return;
  const q =
    typeof node[0] === "number" &&
    typeof node[1] === "string" &&
    Array.isArray(node[4]) &&
    Array.isArray((node[4] as unknown[])[0]) &&
    typeof ((node[4] as unknown[])[0] as unknown[])[0] === "number";
  if (q) out.push(node as unknown[]);
  for (const child of node) walkQuestions(child, out);
}

function extractImageUrl(question: unknown[]): string | null {
  // sometimes image is a direct URL
  const imgField = question[9];
  if (Array.isArray(imgField) && Array.isArray(imgField[0])) {
    const first = imgField[0] as unknown[];
    const blob = typeof first[0] === "string" ? first[0] : null;
    if (blob && blob.startsWith("http")) return blob;
  }
  const raw = JSON.stringify(question);
  const m = raw.match(/https:\/\/[a-z0-9.-]*googleusercontent\.com\/[^\s"\\]+/);
  if (m) return m[0];
  const m2 = raw.match(/https:\/\/docs\.google\.com\/forms-images-rt\/[^\s"\\]+/);
  if (m2) return m2[0];
  return null;
}

function extractAllFormImageUrls(html: string): string[] {
  const urls: string[] = [];
  const re = /https:\/\/docs\.google\.com\/forms-images-rt\/[^\s"'<>\\]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const u = m[0].replace(/&amp;/g, "&");
    if (!urls.includes(u)) urls.push(u);
  }
  return urls;
}

function parseQuestions(html: string): { title: string; questions: FormQuestion[] } {
  const dataMatch = html.match(/FB_PUBLIC_LOAD_DATA_\s*=\s*([\s\S]*?);\s*<\/script>/);
  if (!dataMatch) {
    throw new Error("Could not read form data (is this a public Google Form view URL?)");
  }
  const data = JSON.parse(dataMatch[1]) as unknown[];
  const meta = (data[1] ?? []) as unknown[];
  const title =
    (typeof meta[8] === "string" && meta[8]) ||
    (typeof meta[1] === "string" && meta[1]) ||
    "Google Form";

  const rawQuestions: unknown[][] = [];
  walkQuestions(data, rawQuestions);

  const allImageUrls = extractAllFormImageUrls(html);
  const imagePositions = allImageUrls
    .map((url) => ({ url, idx: html.indexOf(url) }))
    .filter((p) => p.idx >= 0)
    .sort((a, b) => a.idx - b.idx);

  const seen = new Set<number>();
  const questions: FormQuestion[] = [];
  let lastImageIdx = -1;
  for (const q of rawQuestions) {
    const qTitle = String(q[1] ?? "").trim();
    const entryBlock = (q[4] as unknown[])[0] as unknown[];
    const entryId = Number(entryBlock?.[0]);
    if (!qTitle || !Number.isFinite(entryId) || seen.has(entryId)) continue;
    seen.add(entryId);

    // Google renders each question title before its image, so pair by
    // position in the HTML. Keep image positions strictly increasing so
    // duplicate titles still map to their own image (and never reuse one).
    const titleIdx = html.indexOf(qTitle, Math.max(0, lastImageIdx));
    const imagePosition =
      titleIdx >= 0
        ? imagePositions.find(
            (p) => p.idx > titleIdx && p.idx > lastImageIdx,
          )
        : undefined;
    if (imagePosition) lastImageIdx = imagePosition.idx;
    const imageUrl = imagePosition?.url ?? extractImageUrl(q);

    questions.push({ title: qTitle, entryId, imageUrl });
  }

  return { title, questions };
}

export async function POST(request: Request) {
  const guard = await requireAdminOrMod();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { formUrl?: string };
    const formId = extractFormId(String(body.formUrl ?? ""));
    if (!formId) {
      return NextResponse.json(
        { error: "Invalid Google Form URL (expected https://docs.google.com/forms/d/e/<ID>/viewform)" },
        { status: 400 },
      );
    }

    const viewUrl = `https://docs.google.com/forms/d/e/${formId}/viewform`;
    const res = await fetch(viewUrl, {
      redirect: "follow",
      headers: { "accept-language": "vi,en;q=0.9" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `Failed to fetch form (${res.status}). Make sure the form is public.` },
        { status: 400 },
      );
    }
    const html = await res.text();
    const parsed = parseQuestions(html);

    // return only items that look like products (have image or contain a price-like token)
    const items = parsed.questions
      .filter((q) => q.imageUrl || /[-–]\s*[0-9][0-9.,]*\s*(k|tr|m)?/i.test(q.title))
      .map((q) => ({
        // keep raw title so the client can build the same slug as before
        // (re-import upserts the existing row instead of making a duplicate)
        title: q.title,
        ...parseProduct(q.title),
        image_url: q.imageUrl,
        entry_id: q.entryId,
      }));

    return NextResponse.json({
      ok: true,
      formId,
      formTitle: parsed.title,
      totalQuestions: parsed.questions.length,
      items,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to parse form";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
