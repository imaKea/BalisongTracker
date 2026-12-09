"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const URL_PATTERN = /https?:\/\/[^\s<>"']+/g;
const TRAILING_PUNCT = /[.,;:!?)\]]+$/;

function linkify(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const matches = [...text.matchAll(URL_PATTERN)];
  let last = 0;

  matches.forEach((match, i) => {
    const start = match.index ?? 0;
    const raw = match[0];
    const trailing = raw.match(TRAILING_PUNCT)?.[0] ?? "";
    const url = trailing ? raw.slice(0, -trailing.length) : raw;

    if (!url) return;

    if (start > last) {
      nodes.push(<React.Fragment key={`text-${i}`}>{text.slice(last, start)}</React.Fragment>);
    }

    nodes.push(
      <a
        key={`link-${i}`}
        href={url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="break-all text-steel underline decoration-steel/40 underline-offset-2 hover:text-foreground"
      >
        {url}
      </a>
    );

    if (trailing) {
      nodes.push(<React.Fragment key={`punct-${i}`}>{trailing}</React.Fragment>);
    }

    last = start + raw.length;
  });

  if (last < text.length) {
    nodes.push(<React.Fragment key="text-end">{text.slice(last)}</React.Fragment>);
  }

  return nodes;
}

export function CollapsibleDescription({
  content,
  clampLines = 6,
  collapsible = true,
  className,
}: {
  content: string;
  clampLines?: number;
  collapsible?: boolean;
  className?: string;
}) {
  const t = useTranslations("common");
  const ref = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const [lastContent, setLastContent] = useState<string | null>(null);
  const [lastCollapsible, setLastCollapsible] = useState<boolean | null>(null);

  if (content !== lastContent || collapsible !== lastCollapsible) {
    setLastContent(content);
    setLastCollapsible(collapsible);
    setExpanded(false);
    if (!collapsible) {
      setOverflowing(false);
    }
  }

  useEffect(() => {
    if (!collapsible) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      const el = ref.current;
      if (el) setOverflowing(el.scrollHeight > el.clientHeight + 2);
    });

    return () => cancelAnimationFrame(frame);
  }, [content, collapsible]);

  return (
    <div>
      <div
        ref={ref}
        className={cn("whitespace-pre-line break-words", className)}
        style={
          !expanded
            ? {
                display: "-webkit-box",
                WebkitBoxOrient: "vertical",
                WebkitLineClamp: clampLines,
                overflow: "hidden",
              }
            : undefined
        }
      >
        {linkify(content)}
      </div>

      {collapsible && overflowing && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-steel hover:text-foreground"
        >
          {expanded ? t("showLess") : t("showMore")}
        </button>
      )}
    </div>
  );
}
