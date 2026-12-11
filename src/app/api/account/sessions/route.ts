import { NextResponse } from "next/server";
import { createAdminSupabaseClient, createServerSupabaseClient } from "@/lib/supabase/server";

type SessionRow = { id: string; current: boolean; created_at: string | null; last_sign_in_at: string | null; user_agent: string | null; ip: string | null };

/**
 * The installed supabase-js build omits the admin session helpers from its
 * public types, so the shapes used here are declared locally.
 */
type AdminSessionApi = {
  auth: {
    admin: {
      listSessions?: (userId: string) => Promise<{
        data?: {
          sessions?: Array<{
            id: string;
            created_at?: string | null;
            last_sign_in_at?: string | null;
            user_agent?: string | null;
            ip?: string | null;
          }>;
        };
      }>;
      deleteSession?: (sessionId: string) => Promise<{ error: { message: string } | null }>;
    };
  };
};

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const sessions: SessionRow[] = [];
  const admin = createAdminSupabaseClient() as unknown as AdminSessionApi | null;
  const currentSession = (await supabase.auth.getSession()).data.session;

  // Newer supabase-js exposes admin.listSessions; degrade gracefully if absent.
  if (admin) {
    try {
      const { data } = await admin.auth.admin.listSessions!(user.id);
      for (const s of (data?.sessions ?? [])) {
        sessions.push({
          id: s.id, current: s.id === currentSession?.access_token?.slice(-12),
          created_at: s.created_at ?? null, last_sign_in_at: s.last_sign_in_at ?? null,
          user_agent: s.user_agent ?? null, ip: s.ip ?? null,
        });
      }
    } catch {}
  }
  if (sessions.length === 0 && currentSession) {
    sessions.push({
      id: currentSession.refresh_token || currentSession.user.id,
      current: true,
      created_at: currentSession.user.created_at ?? null,
      last_sign_in_at: currentSession.user.last_sign_in_at ?? null,
      user_agent: null, ip: null,
    });
  }
  return NextResponse.json({ sessions });
}

export async function DELETE(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const admin = createAdminSupabaseClient() as unknown as AdminSessionApi | null;

  if (body.sessionId && admin?.auth?.admin?.deleteSession) {
    const currentSession = (await supabase.auth.getSession()).data.session;
    if (body.sessionId === (currentSession?.refresh_token || currentSession?.user.id)) {
      return NextResponse.json({ error: "cannotRevokeCurrent" }, { status: 400 });
    }
    const { error } = await admin.auth.admin.deleteSession(body.sessionId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, revoked: body.sessionId });
  }

  const { error } = await supabase.auth.signOut({ scope: "others" as never });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
