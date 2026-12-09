/**
 * Client-side image compression to WebP (max 1600px, target <= 300 KB)
 * to stay well within Supabase Free 1 GB Storage and 5 GB/month egress.
 */
export async function compressImageToWebP(
  file: File,
  options: { maxDimension?: number; maxBytes?: number } = {}
): Promise<File> {
  const maxDimension = options.maxDimension ?? 1600;
  const maxBytes = options.maxBytes ?? 300 * 1024;

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    maxDimension / Math.max(bitmap.width, bitmap.height)
  );
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let quality = 0.85;
  let blob: Blob | null = null;

  while (quality >= 0.4) {
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", quality)
    );
    if (blob && blob.size <= maxBytes) break;
    quality -= 0.1;
  }

  if (!blob) {
    throw new Error("Failed to encode WebP image");
  }

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return new File([blob], `${baseName}.webp`, { type: "image/webp" });
}
