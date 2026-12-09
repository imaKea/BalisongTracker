import Papa from "papaparse";
import { normalizeForMatch } from "./normalize";

export const HEADER_HINT_ALIASES = new Set([
  "name",
  "trick",
  "trick name",
  "ten",
  "ten trick",
  "ten tieng anh",
  "name_en",
  "name_vi",
  "ten tieng viet",
  "vietnamese name",
  "category",
  "level",
  "difficulty",
  "cap do",
  "do kho",
  "loai",
  "nhom",
  "description",
  "how to",
  "notes",
  "mo ta",
  "huong dan",
  "video",
  "youtube",
  "link",
  "tutorial",
  "url",
  "credit",
  "author",
  "creator",
  "tac gia",
  "nguon",
  "prerequisite",
  "prerequisites",
  "requires",
  "related",
  "order",
  "stt",
  "thu tu",
]);

export function parseCsvMatrix(csvText: string): string[][] {
  const stripped = csvText.replace(/^\uFEFF/, "");
  const parsed = Papa.parse<string[]>(stripped, {
    skipEmptyLines: "greedy",
  });
  return (parsed.data ?? []).map((row) =>
    row.map((cell) => (cell ?? "").toString())
  );
}

export function parseTsvMatrix(tsvText: string): string[][] {
  const stripped = tsvText.replace(/^\uFEFF/, "");
  const parsed = Papa.parse<string[]>(stripped, {
    delimiter: "\t",
    skipEmptyLines: "greedy",
  });
  return (parsed.data ?? []).map((row) =>
    row.map((cell) => (cell ?? "").toString())
  );
}

export function detectHeaderRowIndex(matrix: string[][]): number {
  const limit = Math.min(matrix.length, 15);
  for (let i = 0; i < limit; i++) {
    const row = matrix[i] ?? [];
    let matches = 0;
    for (const cell of row) {
      const norm = normalizeForMatch(cell);
      if (norm && HEADER_HINT_ALIASES.has(norm)) {
        matches++;
      }
    }
    if (matches >= 2) return i;
  }
  return 0;
}

export function fillDownMergedColumn(
  rows: string[][],
  colIndex: number
): string[][] {
  let lastVal = "";
  return rows.map((row) => {
    const copy = [...row];
    const current = (copy[colIndex] ?? "").trim();
    if (current) {
      lastVal = current;
    } else if (lastVal) {
      copy[colIndex] = lastVal;
    }
    return copy;
  });
}
