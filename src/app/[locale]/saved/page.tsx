import { setRequestLocale } from "next-intl/server";
import { SavedClient } from "@/components/account/SavedClient";

export default async function SavedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <SavedClient />;
}
