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
  if (!supabase || !admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`avatar_upload:${user.id}`, 10, 3600);
  if (!rl.allowed) {
    return NextResponse.json({ error: "rateLimited" }, { status: 429 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "invalidFile" }, { status: 400 });
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const valid = validateImageUpload(file, buffer, 1024 * 1024);
  if (!valid.ok) {
    return NextResponse.json({ error: valid.error }, { status: 400 });
  }

  const storagePath = `${user.id}/avatar-${Date.now()}.${valid.ext}`;

  const { error: uploadError } = await admin.storage
    .from("avatars")
    .upload(storagePath, buffer, {
      contentType: valid.mime,
      upsert: true,
    });

  if (uploadError) {
    return NextResponse.json({ error: "uploadFailed" }, { status: 500 });
  }

  const { data: pub } = admin.storage
    .from("avatars")
    .getPublicUrl(storagePath);

  const { error: updateError } = await admin
    .from("profiles")
    .update({ avatar_url: pub.publicUrl })
    .eq("id", user.id);

  if (updateError) {
    console.error("[AVATAR] profile update failed:", updateError.message);
    return NextResponse.json({ error: "uploadFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, avatarUrl: pub.publicUrl });
}
