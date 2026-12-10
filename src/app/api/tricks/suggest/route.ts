import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { suggestTrickSchema } from "@/lib/validations/phase2";
import { checkRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/utils";
import { parseVideoUrl, youtubeUrlFromParsed } from "@/lib/video";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const rl = await checkRateLimit(`suggest_trick:${user.id}`, 10, 3600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const body = await request.json();
    const parsed = suggestTrickSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }

    const suffix = crypto.randomBytes(3).toString("hex");
    const baseSlug = slugify(parsed.data.nameEn) || "trick";
    const slug = `${baseSlug}-${suffix}`;
    const rawVideo = parsed.data.videoUrl || parsed.data.youtubeUrl || "";
    const parsedVideo = parseVideoUrl(rawVideo);

    const { error } = await supabase.from("tricks").insert({
      slug,
      name_en: sanitizeText(parsed.data.nameEn),
      name_vi: sanitizeText(parsed.data.nameVi),
      category: parsed.data.category,
      description_en: sanitizeText(parsed.data.descriptionEn || ""),
      description_vi: sanitizeText(parsed.data.descriptionVi || ""),
      youtube_url: youtubeUrlFromParsed(parsedVideo),
      video_url: parsedVideo?.url ?? null,
      video_platform: parsedVideo?.platform ?? null,
      video_embed_url: parsedVideo?.embedUrl ?? null,
      video_credit_name: parsed.data.videoCreditName
        ? sanitizeText(parsed.data.videoCreditName)
        : null,
      video_credit_url: parsed.data.videoCreditUrl || null,
      status: "pending",
      created_by: user.id,
    });

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
