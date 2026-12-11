import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ badges: [], helpfulCount: 0 });
    }

    // Get earned badges
    const { data: earnedBadges, error: badgesError } = await supabase
      .from("earned_badges")
      .select(
        "badge_id, badges(badge_type, criteria_en, criteria_vi, earned_at)"
      )
      .eq("user_id", user.id);

    if (badgesError) {
      console.error("[REPUTATION] badges query failed:", badgesError.message);
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    // Helpful votes cast by this user (helpful_votes has voter_id, not
    // user_id; RLS also only exposes the voter's own rows).
    const { count: helpfulCount, error: votesError } = await supabase
      .from("helpful_votes")
      .select("id", { count: "exact", head: true })
      .eq("voter_id", user.id);

    if (votesError) {
      console.error("[REPUTATION] votes query failed:", votesError.message);
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    return NextResponse.json({
      badges: earnedBadges.map((eb) => eb.badges).filter(Boolean),
      helpfulCount: helpfulCount ?? 0,
    });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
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

    const { type, contributionId } = await request.json();

    if (!type) {
      return NextResponse.json({ error: "missingType" }, { status: 400 });
    }

    // Prevent self-voting on helpful votes
    if (type === "helpful_vote" && contributionId) {
      const { data: existing } = await supabase
        .from("helpful_votes")
        .select("*")
        .eq("voter_id", user.id)
        .eq("contribution_id", contributionId)
        .maybeSingle();

      if (existing) {
        return NextResponse.json({ error: "alreadyVoted" }, { status: 409 });
      }

      // Prevent automated score manipulation - limit votes per user
      const { count } = await supabase
        .from("helpful_votes")
        .select("id", { count: "exact", head: true })
        .eq("voter_id", user.id);

      if (count && count >= 50) {
        return NextResponse.json({ error: "voteLimitExceeded" }, { status: 429 });
      }

      const { error } = await supabase
        .from("helpful_votes")
        .insert({
          voter_id: user.id,
          contribution_id: contributionId,
        });

      if (error) {
        return NextResponse.json({ error: "serverError" }, { status: 500 });
      }

      // Update contribution helpful count (best-effort)
      const { data: contrib } = await supabase
        .from("community_contributions")
        .select("helpful_count")
        .eq("id", contributionId)
        .maybeSingle();
      if (contrib) {
        await supabase
          .from("community_contributions")
          .update({ helpful_count: (contrib.helpful_count || 0) + 1 })
          .eq("id", contributionId);
      }

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "invalidType" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}