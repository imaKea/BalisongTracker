import React from "react";

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const SUPPORTED_TAGS = new Set([
  "b",
  "i",
  "u",
  "s",
  "center",
  "centre",
  "quote",
  "spoiler",
  "img",
  "url",
  "color",
  "size",
  "box",
  "notice",
  "profile",
  "imagemap",
]);

const TAG_RE = /\[(\/?)([a-zA-Z]+)(?:=([^[\]]*))?\]/;

function findClosingTag(
  input: string,
  name: string,
  from: number
): { innerEnd: number; end: number } | null {
  let depth = 1;
  const re = /\[(\/?)([a-zA-Z]+)(?:=([^[\]]*))?\]/g;
  re.lastIndex = from;

  let match: RegExpExecArray | null;
  while ((match = re.exec(input))) {
    const closing = match[1] === "/";
    const tag = match[2].toLowerCase();
    if (tag !== name) continue;

    if (closing) {
      depth -= 1;
      if (depth === 0) {
        return {
          innerEnd: match.index,
          end: match.index + match[0].length,
        };
      }
    } else {
      depth += 1;
    }
  }

  return null;
}

function safeColor(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  if (/^[a-zA-Z]{3,20}$/.test(trimmed)) return trimmed;
  return null;
}

function safeSize(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? "100", 10);
  if (!Number.isFinite(parsed)) return 100;
  return Math.min(300, Math.max(30, parsed));
}

interface ImageMapRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  url: string | null;
  title: string;
}

function clampPercent(value: string): number {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(100, Math.max(0, parsed));
}

function parseImageMap(inner: string): {
  src: string;
  regions: ImageMapRegion[];
} | null {
  const lines = inner
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return null;

  const src = lines[0];
  if (!isSafeHttpUrl(src)) return null;

  const regions: ImageMapRegion[] = [];
  for (const line of lines.slice(1)) {
    const parts = line.split(/\s+/);
    if (parts.length < 4) continue;

    const x = clampPercent(parts[0]);
    const y = clampPercent(parts[1]);
    const width = clampPercent(parts[2]);
    const height = clampPercent(parts[3]);

    const rest = parts.slice(4);
    const url = rest.find((part) => isSafeHttpUrl(part)) ?? null;
    const title = rest
      .filter((part) => part !== url)
      .join(" ")
      .replace(/^#/, "");

    regions.push({ x, y, width, height, url, title });
  }

  return { src, regions };
}

function renderImageMap(inner: string, key: string): React.ReactNode {
  const map = parseImageMap(inner);
  if (!map) return null;

  return (
    <div
      key={key}
      className="relative my-3 inline-block max-w-full overflow-hidden rounded-xl border border-outline"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={map.src}
        alt="Profile media"
        loading="lazy"
        className="block h-auto max-w-full"
      />
      {map.regions.map((region, index) => {
        const style: React.CSSProperties = {
          left: `${region.x}%`,
          top: `${region.y}%`,
          width: `${region.width}%`,
          height: `${region.height}%`,
        };
        const label = region.title || `Image map region ${index + 1}`;

        if (region.url) {
          return (
            <a
              key={`${key}-map-${index}`}
              href={region.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              title={region.title || undefined}
              aria-label={label}
              style={style}
              className="absolute block rounded-sm transition-colors hover:bg-surface-raised focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          );
        }

        return (
          <span
            key={`${key}-map-${index}`}
            title={region.title || undefined}
            aria-label={label}
            style={style}
            className="absolute block"
          />
        );
      })}
    </div>
  );
}

function renderTag(
  name: string,
  value: string | undefined,
  inner: string,
  key: string
): React.ReactNode {
  const children =
    name === "img" || name === "imagemap" || name === "url"
      ? name === "url"
        ? parseBbcodeNodes(inner, key)
        : null
      : parseBbcodeNodes(inner, key);

  switch (name) {
    case "b":
      return (
        <strong key={key} className="font-semibold text-foreground">
          {children}
        </strong>
      );
    case "i":
      return (
        <em key={key} className="italic">
          {children}
        </em>
      );
    case "u":
      return (
        <span key={key} className="underline">
          {children}
        </span>
      );
    case "s":
      return (
        <span key={key} className="line-through opacity-75">
          {children}
        </span>
      );
    case "center":
    case "centre":
      return (
        <div key={key} className="text-center">
          {children}
        </div>
      );
    case "quote":
      return (
        <blockquote
          key={key}
          className="my-2 rounded-r-lg border-l-2 border-primary/60 bg-surface-raised px-3 py-2 text-sm italic"
        >
          {children}
        </blockquote>
      );
    case "spoiler":
      return (
        <details
          key={key}
          className="my-2 rounded-lg border border-outline bg-surface-raised px-3 py-1.5 text-sm"
        >
          <summary className="cursor-pointer font-medium text-steel">
            Spoiler
          </summary>
          <div className="pt-1.5">{children}</div>
        </details>
      );
    case "img": {
      const src = inner.trim();
      if (!isSafeHttpUrl(src)) return null;
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={key}
          src={src}
          alt="Profile media"
          loading="lazy"
          className="my-2 max-h-72 rounded-xl border border-outline object-contain"
        />
      );
    }
    case "url": {
      const href = (value || inner).replace(/\[[^\]]*\]/g, "").trim();
      if (!isSafeHttpUrl(href)) return null;
      return (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-steel underline underline-offset-2 hover:text-foreground"
        >
          {children}
        </a>
      );
    }
    case "color": {
      const color = safeColor(value);
      if (!color) return <React.Fragment key={key}>{children}</React.Fragment>;
      return (
        <span key={key} style={{ color }}>
          {children}
        </span>
      );
    }
    case "size": {
      const size = safeSize(value);
      return (
        <span key={key} style={{ fontSize: `${size}%` }}>
          {children}
        </span>
      );
    }
    case "box": {
      const title = value?.trim();
      return (
        <div
          key={key}
          className="my-2 overflow-hidden rounded-xl border border-outline bg-surface-raised"
        >
          {title && (
            <div className="border-b border-outline bg-surface-raised/60 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {title}
            </div>
          )}
          <div className="px-3 py-2">{children}</div>
        </div>
      );
    }
    case "notice":
      return (
        <div
          key={key}
          className="my-2 rounded-lg border border-info/30 bg-info/10 px-3.5 py-2.5 text-sm text-info"
        >
          {children}
        </div>
      );
    case "profile": {
      const id = value?.trim();
      const label = parseBbcodeNodes(inner, key);
      if (!id) return <React.Fragment key={key}>{label}</React.Fragment>;
      return (
        <a
          key={key}
          href={`https://osu.ppy.sh/users/${encodeURIComponent(id)}`}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-steel underline underline-offset-2 hover:text-foreground"
        >
          {label}
        </a>
      );
    }
    case "imagemap":
      return renderImageMap(inner, key);
    default:
      return null;
  }
}

function parseBbcodeNodes(input: string, keyPrefix = "bb"): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let remaining = input;
  let idx = 0;

  while (remaining.length > 0) {
    const match = TAG_RE.exec(remaining);
    if (!match || match.index === undefined) {
      nodes.push(
        <React.Fragment key={`${keyPrefix}-${idx++}`}>
          {remaining}
        </React.Fragment>
      );
      break;
    }

    if (match.index > 0) {
      nodes.push(
        <React.Fragment key={`${keyPrefix}-${idx++}`}>
          {remaining.slice(0, match.index)}
        </React.Fragment>
      );
    }

    const raw = match[0];
    const isClosing = match[1] === "/";
    const name = match[2].toLowerCase();
    const value = match[3];

    if (isClosing || !SUPPORTED_TAGS.has(name)) {
      nodes.push(
        <React.Fragment key={`${keyPrefix}-${idx++}`}>{raw}</React.Fragment>
      );
      remaining = remaining.slice(match.index + raw.length);
      continue;
    }

    const openingEnd = match.index + raw.length;
    const closing = findClosingTag(remaining, name, openingEnd);

    if (!closing) {
      // Unclosed formatting tags apply to the rest of the text, like osu! BBCode.
      if (name === "img" || name === "imagemap") {
        nodes.push(
          <React.Fragment key={`${keyPrefix}-${idx++}`}>{raw}</React.Fragment>
        );
        remaining = remaining.slice(openingEnd);
        continue;
      }

      nodes.push(
        renderTag(name, value, remaining.slice(openingEnd), `${keyPrefix}-${idx++}`)
      );
      break;
    }

    const inner = remaining.slice(openingEnd, closing.innerEnd);
    nodes.push(renderTag(name, value, inner, `${keyPrefix}-${idx++}`));
    remaining = remaining.slice(closing.end);
  }

  return nodes;
}

export function BbcodeRenderer({ content }: { content: string }) {
  return (
    <div className="space-y-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/90">
      {parseBbcodeNodes(content)}
    </div>
  );
}
