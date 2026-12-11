import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

interface BadgeCriteria {
  type: "verification" | "contribution" | "helpfulness" | "conduct";
  name_en: string;
  name_vi: string;
  description_en: string;
  description_vi: string;
  requirement_en: string;
  requirement_vi: string;
}

const badgeCriteria: BadgeCriteria[] = [
  {
    type: "verification",
    name_en: "Account Verified",
    name_vi: "Tài khoản Đã Xác Minh",
    description_en: "Your identity has been verified by the BalisongTracker team.",
    description_vi: "Tên của bạn đã được kiểm tra và xác nhận bởi đội ngũ BalisongTracker.",
    requirement_en: "Email verified and 18+ confirmed",
    requirement_vi: "Email đã xác minh và 18+ đã được xác nhận",
  },
  {
    type: "contribution",
    name_en: "Community Contributor",
    name_vi: "Đóng góp Cộng đồng",
    description_en: "Published 3+ community posts or contributions.",
    description_vi: "Đăng tải 3+ bài đăng hoặc đóng góp cho cộng đồng.",
    requirement_en: "3+ community posts published",
    requirement_vi: "3+ bài đăng cộng đồng đã đăng",
  },
  {
    type: "helpfulness",
    name_en: "Helpful Contributor",
    name_vi: "Người Contrib Giúp Đỡ",
    description_en: "Your contributions have been marked as helpful by other members.",
    description_vi: "Các đóng góp của bạn đã được các thành viên khác đánh dấu là hữu ích.",
    requirement_en: "5+ helpful votes on contributions",
    requirement_vi: "5+ phiếu hữu ích trên đóng góp",
  },
  {
    type: "conduct",
    name_en: "Community Member",
    name_vi: "Thành viên Cộng đồng",
    description_en: "Maintained positive conduct with no suspensions or bans.",
    description_vi: "Giữ trì hành vi tích cực không có sự tạm khóa hoặc khóa vĩnh viễn.",
    requirement_en: "No suspensions or bans in the past 90 days",
    requirement_vi: "Không có sự tạm khóa hoặc khóa vĩnh viễn trong 90 ngày qua",
  },
];

async function meetsCriteria(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  userId: string,
  badgeType: string
): Promise<boolean> {
  if (!supabase) return false;
  switch (badgeType) {
    case "verification": {
      const { data } = await supabase.from("profiles").select("is_verified").eq("id", userId).maybeSingle();
      return data?.is_verified === true;
    }
    case "contribution": {
      const { count } = await supabase
        .from("community_posts")
        .select("id", { count: "exact", head: true })
        .eq("author_id", userId)
        .eq("status", "published")
        .is("deleted_at", null);
      return (count ?? 0) >= 3;
    }
    case "helpfulness": {
      const { count } = await supabase
        .from("helpful_votes")
        .select("id", { count: "exact", head: true })
        .eq("voter_id", userId);
      return (count ?? 0) >= 5;
    }
    case "conduct": {
      const { data } = await supabase.from("profiles").select("is_banned, suspended_until").eq("id", userId).maybeSingle();
      if (!data || data.is_banned) return false;
      if (data.suspended_until && new Date(data.suspended_until).getTime() > Date.now()) return false;
      const { count } = await supabase
        .from("reports")
        .select("id", { count: "exact", head: true })
        .eq("target_type", "profile")
        .eq("target_id", userId)
        .eq("status", "resolved")
        .gte("created_at", new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString());
      return (count ?? 0) === 0;
    }
    default:
      return false;
  }
}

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
      return NextResponse.json({ badges: [], criteria: badgeCriteria });
    }

    // Get earned badges for this user
    const { data: earned, error } = await supabase
      .from("earned_badges")
      .select(
        "badges(badge_type, earned_at), badges!inner(badge_type, criteria_en, criteria_vi)"
      )
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    // Build badges map from criteria
    const badgesMap = badgeCriteria.reduce((acc, criteria) => {
      acc[criteria.type] = criteria;
      return acc;
    }, {} as Record<string, BadgeCriteria>);

    // Map earned badges to user-friendly format
    type EarnedRow = { earned_at: string; badges: { badge_type: string } | null };
    const earnedRows = (earned as unknown as EarnedRow[]).filter(
      (eb): eb is EarnedRow & { badges: { badge_type: string } } => Boolean(eb.badges)
    );
    const result = earnedRows.map((eb) => ({
      type: eb.badges.badge_type,
      name: badgesMap[eb.badges.badge_type]?.name_en || eb.badges.badge_type,
      description: badgesMap[eb.badges.badge_type]?.description_en || "",
      earned_at: eb.earned_at,
    }));

    return NextResponse.json({ badges: result, criteria: badgeCriteria });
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

    const { badgeType } = await request.json();

    if (!badgeType) {
      return NextResponse.json({ error: "missingBadgeType" }, { status: 400 });
    }

    // Validate badge type
    const validTypes = [
      "verification",
      "contribution",
      "helpfulness",
      "conduct",
    ];
    if (!validTypes.includes(badgeType)) {
      return NextResponse.json({ error: "invalidBadgeType" }, { status: 400 });
    }

    // Criteria are checked on the server. A client cannot claim a badge.
    const eligible = await meetsCriteria(supabase, user.id, badgeType);
    if (!eligible) {
      return NextResponse.json({ error: "criteriaNotMet" }, { status: 403 });
    }

    const { data: badge, error: badgeError } = await supabase
      .from("badges")
      .upsert(
        {
          user_id: user.id,
          badge_type: badgeType,
          criteria_en: badgeCriteria.find((b) => b.type === badgeType)?.requirement_en ?? null,
          criteria_vi: badgeCriteria.find((b) => b.type === badgeType)?.requirement_vi ?? null,
        },
        { onConflict: "user_id,badge_type" }
      )
      .select("id")
      .single();

    if (badgeError || !badge) {
      console.error("[REPUTATION] badge upsert failed:", badgeError?.message);
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    const { error } = await supabase
      .from("earned_badges")
      .upsert({ user_id: user.id, badge_id: badge.id }, { onConflict: "user_id,badge_id" });

    if (error) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, badgeId: badge.id });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}