import { setRequestLocale } from "next-intl/server";
import { ModerationClient } from "@/components/account/ModerationClient";

export default async function ModerationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ModerationClient />;
}
