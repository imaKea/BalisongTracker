import {
  cleanCellText,
  ensureUniqueSlug,
  generateSlug,
  normalizeForMatch,
  normalizeVideoUrl,
} from "./normalize";
import {
  detectCircularPrerequisites,
  mapCategoryValue,
  type TargetField,
} from "./mapper";
import type { TrickCategoryKey } from "@/types/database";

export interface ExistingTrickRef {
  id: string;
  slug: string;
  name_en: string;
  name_vi: string;
  external_id: string | null;
}

export interface PreviewRow {
  rowNumber: number;
  tabName: string;
  status: "new" | "update" | "duplicate_in_sheet" | "skipped" | "error";
  existingId?: string;
  externalId: string | null;
  slug: string;
  nameEn: string;
  nameVi: string;
  category: TrickCategoryKey | null;
  descriptionEn: string;
  descriptionVi: string;
  youtubeUrl: string | null;
  videoUrl: string | null;
  videoPlatform: "youtube" | "instagram" | "tiktok" | "facebook" | "x" | null;
  videoEmbedUrl: string | null;
  videoCreditName: string | null;
  imageUrl: string | null;
  prerequisiteNames: string[];
  relatedNames: string[];
  sortOrder: number;
  warnings: string[];
  errors: string[];
  included: boolean;
}

export interface ImportOptions {
  mode: "create_only" | "update_non_empty" | "update_overwrite";
  resultStatus: "published" | "pending";
  copyMissingTranslation: boolean;
  sortOrderMode: "sheet" | "append";
  autoCreateMissingPrereqs: boolean;
}

export function validateAndPreviewRows(params: {
  rows: string[][];
  tabName: string;
  mapping: Record<number, TargetField>;
  tabCategoryOverride: TrickCategoryKey | null;
  customCategoryMap: Record<string, TrickCategoryKey>;
  existingTricks: ExistingTrickRef[];
  options: ImportOptions;
}): PreviewRow[] {
  const {
    rows,
    tabName,
    mapping,
    tabCategoryOverride,
    customCategoryMap,
    existingTricks,
    options,
  } = params;

  const usedSlugs = new Set(existingTricks.map((t) => t.slug));
  const byExternalId = new Map<string, ExistingTrickRef>();
  const byNormName = new Map<string, ExistingTrickRef>();

  for (const t of existingTricks) {
    if (t.external_id) byExternalId.set(t.external_id, t);
    byNormName.set(normalizeForMatch(t.name_en), t);
    if (t.name_vi) byNormName.set(normalizeForMatch(t.name_vi), t);
  }

  const seenInSheet = new Set<string>();
  const preview: PreviewRow[] = [];

  rows.forEach((rawRow, idx) => {
    const rowNumber = idx + 1;
    const fields: Partial<Record<TargetField, string>> = {};

    for (const [colIdxStr, target] of Object.entries(mapping)) {
      if (target === "ignore") continue;
      const val = cleanCellText(rawRow[Number(colIdxStr)], target.startsWith("name") ? 120 : 5000);
      if (val) fields[target] = val;
    }

    let nameEn = fields.name_en || "";
    let nameVi = fields.name_vi || "";
    if (!nameEn && nameVi) nameEn = nameVi;
    if (options.copyMissingTranslation && nameEn && !nameVi) nameVi = nameEn;

    const warnings: string[] = [];
    const errors: string[] = [];

    if (!nameEn) {
      errors.push("Missing trick name");
    }

    const category =
      tabCategoryOverride ??
      (fields.category ? mapCategoryValue(fields.category, customCategoryMap) : null);

    if (!category) {
      errors.push(
        fields.category
          ? `Unknown category "${fields.category}"`
          : "Missing category"
      );
    }

    const descriptionEn = fields.description_en || "";
    let descriptionVi = fields.description_vi || "";
    if (options.copyMissingTranslation && descriptionEn && !descriptionVi) {
      descriptionVi = descriptionEn;
    }
    if (!descriptionEn && !descriptionVi) {
      warnings.push("Missing description");
    }

    const vid = normalizeVideoUrl(fields.video_url);
    if (vid.warning) warnings.push(vid.warning);
    if (!vid.url && !vid.warning) warnings.push("Missing video URL");

    const externalId = fields.external_id || null;
    const normName = normalizeForMatch(nameEn);

    let existing: ExistingTrickRef | undefined;
    if (externalId && byExternalId.has(externalId)) {
      existing = byExternalId.get(externalId);
    } else if (normName && byNormName.has(normName)) {
      existing = byNormName.get(normName);
    }

    let status: PreviewRow["status"] = "new";
    if (errors.length > 0) {
      status = "error";
    } else if (normName && seenInSheet.has(normName)) {
      status = "duplicate_in_sheet";
      warnings.push("Duplicate name within sheet");
    } else if (existing) {
      status = options.mode === "create_only" ? "skipped" : "update";
    }

    if (normName) seenInSheet.add(normName);

    const slug = existing
      ? existing.slug
      : ensureUniqueSlug(generateSlug(nameEn || `trick-${rowNumber}`), usedSlugs);

    const splitList = (s?: string) =>
      (s || "")
        .split(/[,;\n]+/)
        .map((x) => cleanCellText(x, 120))
        .filter(Boolean);

    preview.push({
      rowNumber,
      tabName,
      status,
      existingId: existing?.id,
      externalId,
      slug,
      nameEn,
      nameVi: nameVi || nameEn,
      category,
      descriptionEn,
      descriptionVi,
      youtubeUrl: vid.platform === "youtube" ? vid.url : null,
      videoUrl: vid.url,
      videoPlatform: vid.platform,
      videoEmbedUrl: vid.embedUrl,
      videoCreditName: fields.video_credit || null,
      imageUrl: fields.image_url || null,
      prerequisiteNames: splitList(fields.prerequisites),
      relatedNames: splitList(fields.related),
      sortOrder: fields.sort_order ? Number(fields.sort_order) || rowNumber : rowNumber,
      warnings,
      errors,
      included: status === "new" || status === "update",
    });
  });

  // Second pass: prerequisite resolution & circular detection
  const knownNames = new Set<string>([
    ...byNormName.keys(),
    ...preview.filter((r) => r.nameEn).map((r) => normalizeForMatch(r.nameEn)),
  ]);
  const edges = new Map<string, string[]>();

  for (const row of preview) {
    const key = normalizeForMatch(row.nameEn);
    const prereqKeys: string[] = [];
    for (const pName of row.prerequisiteNames) {
      const pKey = normalizeForMatch(pName);
      if (!knownNames.has(pKey)) {
        row.warnings.push(`Unresolved prerequisite: "${pName}"`);
      } else {
        prereqKeys.push(pKey);
      }
    }
    if (key) edges.set(key, prereqKeys);
  }

  const cycles = new Set(detectCircularPrerequisites(edges));
  for (const row of preview) {
    if (cycles.has(normalizeForMatch(row.nameEn))) {
      row.errors.push("Circular prerequisite detected");
      row.status = "error";
      row.included = false;
    }
  }

  return preview;
}
