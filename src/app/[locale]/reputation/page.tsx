import { setRequestLocale } from "next-intl/server";
import { ReputationClient } from "@/components/community/ReputationClient";

export default async function ReputationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ReputationClient />;
}
