import { NextResponse } from "next/server";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const IMAGE_TYPES = new Set([
  "image/avif",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function parseGoogleFormsImageUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    const allowedHost =
      url.hostname === "docs.google.com" ||
      url.hostname.endsWith(".googleusercontent.com");

    if (
      url.protocol !== "https:" ||
      url.port ||
      url.username ||
      url.password ||
      !allowedHost ||
      !/\/(?:rd-)?forms-images-rt\//.test(url.pathname)
    ) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}

async function readImageBody(
  response: Response
): Promise<{ body: Uint8Array } | { tooLarge: true } | null> {
  const reader = response.body?.getReader();
  if (!reader) return null;

  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_IMAGE_SIZE) {
      await reader.cancel();
      return { tooLarge: true };
    }
    chunks.push(value);
  }

  if (size === 0) return null;

  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { body };
}

export async function GET(request: Request) {
  const source = new URL(request.url).searchParams.get("url");
  const parsedUrl = source ? parseGoogleFormsImageUrl(source) : null;
  if (!parsedUrl) {
    return NextResponse.json(
      { error: "Invalid Google Forms image URL" },
      { status: 400 }
    );
  }
  let upstreamUrl: URL = parsedUrl;

  try {
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const response: Response = await fetch(upstreamUrl, {
        headers: {
          accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        },
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
      });

      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location: string | null = response.headers.get("location");
        const redirectUrl: URL | null = location
          ? parseGoogleFormsImageUrl(new URL(location, upstreamUrl).href)
          : null;
        await response.body?.cancel();
        if (!redirectUrl || redirects === MAX_REDIRECTS) {
          return NextResponse.json(
            { error: "Google Forms image redirect is not allowed" },
            { status: 502 }
          );
        }
        upstreamUrl = redirectUrl;
        continue;
      }

      if (!response.ok) {
        return NextResponse.json(
          { error: "Google Forms image could not be fetched" },
          { status: 502 }
        );
      }

      const contentType = response.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase();
      if (!contentType || !IMAGE_TYPES.has(contentType)) {
        return NextResponse.json(
          { error: "Google Forms returned an unsupported image type" },
          { status: 415 }
        );
      }

      const declaredSize = Number(response.headers.get("content-length"));
      if (declaredSize > MAX_IMAGE_SIZE) {
        await response.body?.cancel();
        return NextResponse.json(
          { error: "Google Forms image is too large" },
          { status: 413 }
        );
      }

      const image = await readImageBody(response);
      if (!image) {
        return NextResponse.json(
          { error: "Google Forms returned an empty image" },
          { status: 502 }
        );
      }
      if ("tooLarge" in image) {
        return NextResponse.json(
          { error: "Google Forms image is too large" },
          { status: 413 }
        );
      }

      const imageBuffer = new ArrayBuffer(image.body.byteLength);
      new Uint8Array(imageBuffer).set(image.body);
      return new Response(imageBuffer, {
        headers: {
          "Cache-Control": "public, max-age=3600, s-maxage=86400",
          "Content-Type": contentType,
          "Cross-Origin-Resource-Policy": "same-origin",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  } catch {
    return NextResponse.json(
      { error: "Google Forms image could not be fetched" },
      { status: 502 }
    );
  }

  return NextResponse.json(
    { error: "Google Forms image redirect limit exceeded" },
    { status: 502 }
  );
}
