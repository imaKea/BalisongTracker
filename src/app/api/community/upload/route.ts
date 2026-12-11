import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { validateImageUpload } from "@/lib/images/validate";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const rl = await checkRateLimit(`community_upload:${user.id}`, 20, 3600);
  if (!rl.allowed) return NextResponse.json({ error: "rateLimited" }, { status: 429 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "missingFile" }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const valid = validateImageUpload(file, buffer, 2 * 1024 * 1024);
  if (!valid.ok) return NextResponse.json({ error: valid.error }, { status: 400 });

  const path = `${user.id}/${crypto.randomUUID()}.${valid.ext}`;
  // Upload through the service_role client: regular users have no direct
  // INSERT policy on this bucket anymore (migration 0033), so every byte
  // stored here passed validateImageUpload's magic-byte check above.
  const { error } = await admin.storage
    .from("post-images")
    .upload(path, buffer, { contentType: valid.mime, upsert: false });
  if (error) {
    console.error("[COMMUNITY_UPLOAD] storage upload failed:", error.message);
    return NextResponse.json({ error: "uploadFailed" }, { status: 500 });
  }

  const { data: pub } = admin.storage.from("post-images").getPublicUrl(path);
  return NextResponse.json({ ok: true, url: pub.publicUrl, path });
}
