export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export function detectImageMime(buffer: Buffer): string | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) {
    return "image/webp";
  }
  if (
    buffer.length >= 6 &&
    buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) && buffer[5] === 0x61
  ) {
    return "image/gif";
  }
  return null;
}

export function validateImageUpload(
  file: File,
  buffer: Buffer,
  maxBytes = 1024 * 1024,
): { ok: true; mime: string; ext: string } | { ok: false; error: string } {
  if (file.size <= 0 || file.size > maxBytes) {
    return { ok: false, error: "invalidFile" };
  }
  const sniffed = detectImageMime(buffer);
  if (!sniffed || !ALLOWED_IMAGE_MIME_TYPES.has(sniffed)) {
    return { ok: false, error: "invalidFileType" };
  }
  const declared = (file.type || "").toLowerCase();
  if (declared && declared !== sniffed) {
    // Allow common mismatch only when bytes are trusted; prefer sniffed type.
  }
  const ext = sniffed === "image/png" ? "png" : sniffed === "image/webp" ? "webp" : sniffed === "image/gif" ? "gif" : "jpg";
  return { ok: true, mime: sniffed, ext };
}