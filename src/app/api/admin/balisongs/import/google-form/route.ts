import { NextResponse } from "next/server";
import { requireAdminOrMod } from "@/lib/auth/admin-guard";

type FormQuestion = {
  title: string;
  entryId: number;
  imageUrl: string | null;
};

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

  const seen = new Set<number>();
  const questions: FormQuestion[] = [];
  let imgIndex = 0;
  for (const q of rawQuestions) {
    const qTitle = String(q[1] ?? "").trim();
    const entryBlock = (q[4] as unknown[])[0] as unknown[];
    const entryId = Number(entryBlock?.[0]);
    if (!qTitle || !Number.isFinite(entryId) || seen.has(entryId)) continue;
    seen.add(entryId);

    let imageUrl = extractImageUrl(q);
    // FB data often contains blob id but not the rt URL; pair by order when counts align
    if (!imageUrl) {
      const hasImageBlob = JSON.stringify(q[9] ?? null).includes("IMAGE");
      if (hasImageBlob && imgIndex < allImageUrls.length) {
        imageUrl = allImageUrls[imgIndex];
      }
    } else if (imageUrl.includes("forms-images-rt")) {
      // keep
    }
    // advance index when this question carries an image slot
    const hasImageSlot =
      Array.isArray(q[9]) || JSON.stringify(q).includes("s-blob-v1-IMAGE");
    if (hasImageSlot) imgIndex++;

    questions.push({ title: qTitle, entryId, imageUrl });
  }

  // Fallback: if we couldn't pair by blob, but counts match, assign by order
  const withSlot = questions.filter((q) => q.imageUrl || true);
  if (questions.length === allImageUrls.length && questions.every((q) => !q.imageUrl)) {
    questions.forEach((q, i) => {
      q.imageUrl = allImageUrls[i] ?? null;
    });
  } else if (allImageUrls.length > 0 && questions.some((q) => !q.imageUrl)) {
    // best-effort: fill missing in order for questions that look like products
    let j = 0;
    for (const q of questions) {
      if (!q.imageUrl && j < allImageUrls.length) {
        // only assign if this question had an image blob marker
        // (we already tried above) - skip to avoid misalignment
      }
      if (q.imageUrl) j++;
    }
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
        name: q.title,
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
