"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  getImageSrc,
  isGoogleFormsImageUrl,
} from "@/lib/images/url";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CollapsibleDescription } from "@/components/content/CollapsibleDescription";
import { Search, ExternalLink } from "lucide-react";
import type { HandleType, PivotType } from "@/types/database";

export interface CatalogBalisongItem {
  id: string;
  slug: string;
  name: string;
  handle_type: HandleType;
  pivot_type: PivotType | null;
  description_en: string | null;
  description_vi: string | null;
  materials: string | null;
  approx_price: number | null;
  currency: string;
  official_store_url: string | null;
  is_clone: boolean;
  clone_of_text: string | null;
  is_placeholder: boolean;
  created_at: string;
  brand: { id: string; name: string; slug: string } | null;
  primary_image_url: string | null;
}

export interface BrandOption {
  id: string;
  name: string;
}

export function BalisongCatalogClient({
  items,
  brands,
}: {
  items: CatalogBalisongItem[];
  brands: BrandOption[];
}) {
  const t = useTranslations("balisongs");
  const locale = useLocale();

  const [search, setSearch] = useState("");
  const [brandId, setBrandId] = useState("all");
  const [handleType, setHandleType] = useState("all");
  const [pivotType, setPivotType] = useState("all");
  const [cloneFilter, setCloneFilter] = useState<"all" | "genuine" | "clone">(
    "all"
  );
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<"newest" | "name" | "price_asc" | "price_desc">(
    "newest"
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = minPrice ? Number(minPrice) : null;
    const max = maxPrice ? Number(maxPrice) : null;

    const list = items.filter((item) => {
      if (brandId !== "all" && item.brand?.id !== brandId) return false;
      if (handleType !== "all" && item.handle_type !== handleType) return false;
      if (pivotType !== "all" && item.pivot_type !== pivotType) return false;
      if (cloneFilter === "genuine" && item.is_clone) return false;
      if (cloneFilter === "clone" && !item.is_clone) return false;
      if (min !== null && (item.approx_price === null || item.approx_price < min))
        return false;
      if (max !== null && (item.approx_price === null || item.approx_price > max))
        return false;
      if (q) {
        const matchName = item.name.toLowerCase().includes(q);
        const matchMat = item.materials?.toLowerCase().includes(q);
        const matchBrand = item.brand?.name.toLowerCase().includes(q);
        if (!matchName && !matchMat && !matchBrand) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "price_asc")
        return (a.approx_price ?? Infinity) - (b.approx_price ?? Infinity);
      if (sort === "price_desc")
        return (b.approx_price ?? -1) - (a.approx_price ?? -1);
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [
    items,
    search,
    brandId,
    handleType,
    pivotType,
    cloneFilter,
    minPrice,
    maxPrice,
    sort,
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <span className="eyebrow">02 — {t("title")}</span>
        <h1 className="display-page text-foreground">{t("title")}</h1>
        <p className="max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t("subtitle")}
        </p>
      </div>

      {/* Filter Bar */}
      <div className="shell-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t("searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <select
          aria-label={t("allBrands")}
          value={brandId}
          onChange={(e) => setBrandId(e.target.value)}
          className="select-field"
        >
          <option value="all">{t("allBrands")}</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          aria-label={t("allHandles")}
          value={handleType}
          onChange={(e) => setHandleType(e.target.value)}
          className="select-field"
        >
          <option value="all">{t("allHandles")}</option>
          <option value="channel">Channel</option>
          <option value="sandwich">Sandwich</option>
        </select>

        <select
          aria-label={t("allPivots")}
          value={pivotType}
          onChange={(e) => setPivotType(e.target.value)}
          className="select-field"
        >
          <option value="all">{t("allPivots")}</option>
          <option value="bushing">Bushing</option>
          <option value="washer">Washer</option>
          <option value="bearing">Bearing</option>
          <option value="other">{t("specs.other")}</option>
        </select>

        <select
          value={cloneFilter}
          onChange={(e) =>
            setCloneFilter(e.target.value as "all" | "genuine" | "clone")
          }
          className="select-field"
        >
          <option value="all">{t("allTypes")}</option>
          <option value="genuine">{t("genuineOnly")}</option>
          <option value="clone">{t("clonesOnly")}</option>
        </select>

        <select
          value={sort}
          onChange={(e) =>
            setSort(
              e.target.value as "newest" | "name" | "price_asc" | "price_desc"
            )
          }
          className="select-field"
        >
          <option value="newest">{t("sortNewest")}</option>
          <option value="name">{t("sortName")}</option>
          <option value="price_asc">{t("sortPriceAsc")}</option>
          <option value="price_desc">{t("sortPriceDesc")}</option>
        </select>

        <div className="flex gap-2 sm:col-span-2 lg:col-span-2">
          <Input
            type="number"
            min={0}
            placeholder={t("minPrice")}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />
          <Input
            type="number"
            min={0}
            placeholder={t("maxPrice")}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {t("noResults")}
        </Card>
      ) : (
        <div className="scroll-fade grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Card
              key={item.id}
              className="lift-card flex flex-col overflow-hidden hover:border-steel"
            >
              <Link href={`/balisongs/${item.slug}`} className="block">
                <div className="relative aspect-[4/3] w-full bg-surface-raised">
                  {item.primary_image_url ? (
                    <Image
                      src={getImageSrc(item.primary_image_url)}
                      alt={item.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover"
                      loading="lazy"
                      unoptimized={isGoogleFormsImageUrl(item.primary_image_url)}
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                      No image
                    </div>
                  )}
                </div>
              </Link>

              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.is_clone && (
                    <Badge variant="danger">{t("cloneBadge")}</Badge>
                  )}
                  {item.is_placeholder && (
                    <Badge variant="warning">{t("placeholderBadge")}</Badge>
                  )}
                  <Badge variant="secondary" className="capitalize">
                    {item.handle_type}
                  </Badge>
                  {item.pivot_type && (
                    <Badge variant="outline" className="capitalize">
                      {item.pivot_type}
                    </Badge>
                  )}
                </div>
                <Link href={`/balisongs/${item.slug}`}>
                  <CardTitle className="pt-1 text-base transition-colors hover:text-steel">
                    {item.name}
                  </CardTitle>
                </Link>
                <p className="text-xs text-muted-foreground">
                  {item.brand?.name || "—"}
                  {item.approx_price !== null
                    ? ` · ~${item.approx_price} ${item.currency}`
                    : ""}
                </p>
                {item.is_clone && item.clone_of_text && (
                  <p className="text-xs text-danger">
                    {t("cloneOf", { model: item.clone_of_text })}
                  </p>
                )}
                {(() => {
                  const desc =
                    locale === "vi" ? item.description_vi : item.description_en;
                  return desc ? (
                    <CollapsibleDescription
                      content={desc}
                      clampLines={3}
                      collapsible={false}
                      className="text-xs text-muted-foreground"
                    />
                  ) : null;
                })()}
              </CardHeader>

              <CardContent className="mt-auto pt-2">
                {item.official_store_url && (
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <a
                      href={item.official_store_url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                    >
                      {t("viewOfficialStore")}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
