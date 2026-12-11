import { setRequestLocale } from "next-intl/server";
import { BlockedUsersClient } from "@/components/account/BlockedUsersClient";

export default async function BlockedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <BlockedUsersClient />;
}
