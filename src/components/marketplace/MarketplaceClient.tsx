"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { countryCodeToFlag } from "@/lib/utils";
import { AlertTriangle, Plus, Search, ShieldCheck } from "lucide-react";

export interface MarketplaceListingItem {
  id: string;
  title: string;
  type: "sell" | "buy" | "trade";
  condition: "new" | "like_new" | "used" | "for_parts";
  is_clone: boolean;
  price: number | null;
  currency: string | null;
  country_code: string;
  created_at: string;
  seller: {
    display_name: string | null;
    is_verified: boolean;
  } | null;
  primary_image_url: string | null;
}

export function MarketplaceClient({
  listings,
  isAuthenticated,
}: {
  listings: MarketplaceListingItem[];
  isAuthenticated: boolean;
}) {
  const t = useTranslations("marketplace");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [conditionFilter, setConditionFilter] = useState("all");
  const [cloneFilter, setCloneFilter] = useState<"all" | "genuine" | "clone">(
    "all"
  );
  const [countryFilter, setCountryFilter] = useState("all");

  const countries = useMemo(() => {
    return Array.from(new Set(listings.map((l) => l.country_code))).sort();
  }, [listings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return listings.filter((l) => {
      if (typeFilter !== "all" && l.type !== typeFilter) return false;
      if (conditionFilter !== "all" && l.condition !== conditionFilter)
        return false;
      if (cloneFilter === "genuine" && l.is_clone) return false;
      if (cloneFilter === "clone" && !l.is_clone) return false;
      if (countryFilter !== "all" && l.country_code !== countryFilter)
        return false;
      if (q && !l.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [listings, search, typeFilter, conditionFilter, cloneFilter, countryFilter]);

  return (
    <div className="space-y-6">
      {/* Permanent Warning Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm leading-relaxed text-warning">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        <p>{t("warningBanner")}</p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="eyebrow">03 — {t("title")}</span>
          <h1 className="display-page text-foreground">{t("title")}</h1>
          <p className="max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t("subtitle")}
          </p>
        </div>
        {isAuthenticated && (
          <Button asChild>
            <Link href="/marketplace/new">
              <Plus className="h-4 w-4" />
              {t("newListing")}
            </Link>
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="shell-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t("searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <select
          aria-label={t("allTypes")}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="select-field"
        >
          <option value="all">{t("allTypes")}</option>
          <option value="sell">{t("types.sell")}</option>
          <option value="buy">{t("types.buy")}</option>
          <option value="trade">{t("types.trade")}</option>
        </select>

        <select
          aria-label={t("allConditions")}
          value={conditionFilter}
          onChange={(e) => setConditionFilter(e.target.value)}
          className="select-field"
        >
          <option value="all">{t("allConditions")}</option>
          <option value="new">{t("conditions.new")}</option>
          <option value="like_new">{t("conditions.like_new")}</option>
          <option value="used">{t("conditions.used")}</option>
          <option value="for_parts">{t("conditions.for_parts")}</option>
        </select>

        <select
          aria-label={t("clones.all")}
          value={cloneFilter}
          onChange={(e) =>
            setCloneFilter(e.target.value as "all" | "genuine" | "clone")
          }
          className="select-field"
        >
          <option value="all">{t("clones.all")}</option>
          <option value="genuine">{t("clones.genuine")}</option>
          <option value="clone">{t("clones.clone")}</option>
        </select>

        <select
          aria-label={t("allCountries")}
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="select-field"
        >
          <option value="all">{t("allCountries")}</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {countryCodeToFlag(c)} {c}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {t("noResults")}
        </Card>
      ) : (
        <div className="scroll-fade grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const flag = countryCodeToFlag(item.country_code);
            return (
              <Link key={item.id} href={`/marketplace/${item.id}`} className="group block h-full">
                <Card className="lift-card h-full overflow-hidden hover:border-steel">
                  <div className="relative aspect-[4/3] w-full bg-surface-raised">
                    {item.primary_image_url ? (
                      <Image
                        src={item.primary_image_url}
                        alt={item.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                        No image
                      </div>
                    )}
                  </div>
                  <CardHeader>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className="uppercase">{t(`types.${item.type}`)}</Badge>
                      {item.is_clone && <Badge variant="danger">CLONE</Badge>}
                      <Badge variant="secondary">
                        {t(`conditions.${item.condition}`)}
                      </Badge>
                    </div>
                    <CardTitle className="pt-1 text-base line-clamp-1">
                      {item.title}
                    </CardTitle>
                    <div className="flex items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
                      <span className="inline-flex min-w-0 items-center gap-1">
                        {flag} <span className="truncate">{item.seller?.display_name || "User"}</span>
                        {item.seller?.is_verified && (
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-steel" />
                        )}
                      </span>
                      <span className="mono-spec shrink-0 text-sm font-semibold text-steel">
                        {item.price !== null
                          ? `${item.price} ${item.currency || "USD"}`
                          : t(`types.${item.type}`)}
                      </span>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
