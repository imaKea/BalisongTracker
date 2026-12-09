import { normalizeForMatch } from "./normalize";
import type { TrickCategoryKey } from "@/types/database";

export type TargetField =
  | "ignore"
  | "name_en"
  | "name_vi"
  | "category"
  | "description_en"
  | "description_vi"
  | "video_url"
  | "video_credit"
  | "image_url"
  | "prerequisites"
  | "related"
  | "sort_order"
  | "external_id";

const FIELD_ALIASES: Record<Exclude<TargetField, "ignore">, string[]> = {
  name_en: ["name_en", "name", "trick", "trick name", "ten", "ten trick", "ten tieng anh", "english name"],
  name_vi: ["name_vi", "ten tieng viet", "vietnamese name", "ten vi"],
  category: ["category", "level", "difficulty", "cap do", "do kho", "loai", "nhom"],
  description_en: ["description_en", "description", "how to", "notes", "mo ta", "huong dan", "ghi chu"],
  description_vi: ["description_vi", "mo ta tieng viet", "huong dan tieng viet"],
  video_url: ["video_url", "video", "youtube", "link", "tutorial", "url", "video huong dan"],
  video_credit: ["video_credit", "credit", "author", "creator", "by", "tac gia", "nguon"],
  image_url: ["image_url", "image", "img", "anh", "hinh anh", "thumbnail", "photo"],
  prerequisites: ["prerequisites", "prerequisite", "requires", "learn first", "trick tien quyet", "can biet truoc"],
  related: ["related", "similar", "lien quan"],
  sort_order: ["sort_order", "order", "#", "no", "stt", "thu tu"],
  external_id: ["external_id", "id", "sheet id", "ma"],
};

export function autoMapHeaders(headers: string[]): Record<number, TargetField> {
  const mapping: Record<number, TargetField> = {};
  const used = new Set<TargetField>();

  headers.forEach((header, idx) => {
    const norm = normalizeForMatch(header);
    if (!norm) {
      mapping[idx] = "ignore";
      return;
    }

    let matched: TargetField = "ignore";
    for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
      const f = field as Exclude<TargetField, "ignore">;
      if (!used.has(f) && aliases.includes(norm)) {
        matched = f;
        used.add(f);
        break;
      }
    }
    mapping[idx] = matched;
  });

  return mapping;
}

export const DEFAULT_CATEGORY_VALUE_MAP: Record<string, TrickCategoryKey> = {
  basic: "basic",
  beginner: "basic",
  easy: "basic",
  "co ban": "basic",
  intermediate: "intermediate",
  medium: "intermediate",
  "trung binh": "intermediate",
  "trung cap": "intermediate",
  advanced: "advanced",
  hard: "advanced",
  "nang cao": "advanced",
  tech: "tech",
  technical: "tech",
  "ky thuat": "tech",
};

export function mapCategoryValue(
  raw: string,
  customMap: Record<string, TrickCategoryKey> = {}
): TrickCategoryKey | null {
  const norm = normalizeForMatch(raw);
  if (!norm) return null;
  if (customMap[norm]) return customMap[norm];
  return DEFAULT_CATEGORY_VALUE_MAP[norm] ?? null;
}

export function defaultCategoryForTab(tabName: string): TrickCategoryKey | null {
  const norm = normalizeForMatch(tabName);
  if (norm === "beginner" || norm === "basic") return "basic";
  if (norm === "intermediate") return "intermediate";
  if (norm === "advanced") return "advanced";
  if (norm === "tech") return "tech";
  return null;
}

export function detectCircularPrerequisites(
  edges: Map<string, string[]>
): string[] {
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const cycles: string[] = [];

  function dfs(node: string) {
    if (visited.has(node)) return;
    if (visiting.has(node)) {
      cycles.push(node);
      return;
    }
    visiting.add(node);
    for (const next of edges.get(node) ?? []) {
      dfs(next);
    }
    visiting.delete(node);
    visited.add(node);
  }

  for (const node of edges.keys()) {
    dfs(node);
  }
  return cycles;
}
