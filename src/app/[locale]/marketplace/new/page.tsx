import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { NewListingForm } from "@/components/marketplace/NewListingForm";

export default async function NewListingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { userId } = await getCurrentUserAndProfile();
  if (!userId) {
    redirect(`/${locale}/login`);
  }

  const supabase = await createServerSupabaseClient();
  let catalogOptions: { id: string; name: string }[] = [];
  if (supabase) {
    const { data } = await supabase
      .from("balisongs")
      .select("id, name")
      .eq("status", "published")
      .is("deleted_at", null)
      .order("name", { ascending: true });
    if (data) catalogOptions = data;
  }

  return (
    <div className="site-container max-w-3xl py-10 md:py-14">
      <NewListingForm catalogOptions={catalogOptions} />
    </div>
  );
}
