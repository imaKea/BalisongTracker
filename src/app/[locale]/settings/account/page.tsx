import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AccountSettingsClient } from "@/components/account/AccountSettingsClient";

export default async function AccountSettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { userId } = await getCurrentUserAndProfile();
  if (!userId) redirect(`/${locale}/login`);

  const supabase = await createServerSupabaseClient();
  const profileResult = supabase
    ? await supabase.from("profiles").select("username, display_name").eq("id", userId).maybeSingle()
    : null;
  const profile = profileResult?.data ?? null;

  const handle = profile?.username || profile?.display_name || "";
  const auth = supabase ? await supabase.auth.getUser() : null;
  const email = auth?.data.user?.email ?? null;

  return (
    <div className="site-container max-w-3xl py-10 md:py-14">
      <div className="mb-6">
        <h1 className="display-page text-foreground">{locale === "vi" ? "Cài đặt tài khoản" : "Account settings"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{locale === "vi" ? "Quản lý tài khoản, xuất dữ liệu và xóa tài khoản." : "Manage your account, data export, and account deletion."}</p>
      </div>
      <AccountSettingsClient email={email} profileHandle={handle} />
    </div>
  );
}
