import { setRequestLocale } from "next-intl/server";
import { FollowListClient } from "@/components/social/FollowListClient";

export default async function FollowersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ userId?: string }>;
}) {
  const { locale } = await params;
  const { userId } = await searchParams;
  setRequestLocale(locale);
  return <FollowListClient userId={userId} initialType="followers" />;
}
