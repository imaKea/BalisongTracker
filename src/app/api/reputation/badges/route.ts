import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

interface BadgeCriteria {
  type: "verification" | "contribution" | "helpfulness" | "conduct";
  description_en: string;
  description_vi: string;
  requirements: string[];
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
      // Return public badge info
      const badges: BadgeCriteria[] = [
        {
          type: "verification",
          description_en: "Account Verified",
          description_vi: "Tài khoản Đã Xác Minh",
          requirements: ["Email verified", "18+ verified"],
        },
        {
          type: "contribution",
          description_en: "Community Contributor",
          description_vi: "Đóng góp Cộng đồng",
          requirements: ["Published 3+ community posts", "Received 10+ helpful reactions"],
        },
        {
          type: "helpfulness",
          description_en: "Helpful Contributor",
          description_vi: "Người Contrib Giúp Đỡ",
          requirements: ["Marked 5+ contributions as helpful", "Received helpful reactions"],
        },
        {
          type: "conduct",
          description_en: "Community Member",
          description_vi: "Thành viên Cộng đồng",
          requirements: ["No suspensions", "No bans", "Active for 30+ days"],
        },
      ];

      return NextResponse.json({ badges });
    }

    // For authenticated users, check their earned badges
    const { data } = await supabase
      .from("badges")
      .select("*")
      .eq("user_id", user.id);

    return NextResponse.json({ badges: data ?? [] });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}