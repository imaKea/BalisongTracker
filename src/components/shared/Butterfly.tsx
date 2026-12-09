import { cn } from "@/lib/utils";

/**
 * Butterfly line-art, drawn on a 120x100 grid.
 * Exported as a shape so it can be embedded inside other SVG artwork.
 */
export function ButterflyShape({ strokeWidth = 2 }: { strokeWidth?: number }) {
  const wing = (
    <>
      <path d="M 57 39 C 45 20 24 11 13 19 C 3 26 9 41 25 47 C 36 51 49 47 57 41 Z" />
      <path d="M 57 49 C 46 51 32 57 27 68 C 23 78 33 84 42 78 C 50 72 55 60 57 52 Z" />
    </>
  );

  return (
    <g strokeWidth={strokeWidth}>
      {wing}
      <g transform="translate(120 0) scale(-1 1)">
        {wing}
      </g>

      <path d="M 60 26 C 61.4 42 61.4 60 60 74" />
      <circle cx="60" cy="21" r="3.4" />
      <path d="M 58 18 C 52 8 46 5 39 6" />
      <path d="M 62 18 C 68 8 74 5 81 6" />

      <circle cx="30" cy="30" r="3" opacity="0.6" />
      <circle cx="40" cy="68" r="2.6" opacity="0.6" />
      <circle cx="90" cy="30" r="3" opacity="0.6" />
      <circle cx="80" cy="68" r="2.6" opacity="0.6" />
    </g>
  );
}

export function Butterfly({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 100"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cn("h-auto w-full", className)}
    >
      <ButterflyShape />
    </svg>
  );
}

/**
 * Compact filled butterfly for small sizes (16–24px), where the line-art
 * version would lose its shape.
 */
export function ButterflyMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={cn("h-5 w-5", className)}
    >
      <path d="M11.6 10.4 C 9.2 6.1 5.3 4 3.1 5.5 C 1 7 1.9 9.9 4.5 11.6 C 7 13.2 10.3 13.2 11.6 11.3 Z" />
      <path d="M11.6 13.3 C 8.8 13.7 5.8 15.3 5 17.5 C 4.3 19.5 6.3 20.7 8.8 19.6 C 10.3 18.9 11.2 17.1 11.6 15.1 Z" />
      <g transform="translate(24 0) scale(-1 1)">
        <path d="M11.6 10.4 C 9.2 6.1 5.3 4 3.1 5.5 C 1 7 1.9 9.9 4.5 11.6 C 7 13.2 10.3 13.2 11.6 11.3 Z" />
        <path d="M11.6 13.3 C 8.8 13.7 5.8 15.3 5 17.5 C 4.3 19.5 6.3 20.7 8.8 19.6 C 10.3 18.9 11.2 17.1 11.6 15.1 Z" />
      </g>
      <rect x="11.3" y="7.2" width="1.4" height="10.6" rx="0.7" />
    </svg>
  );
}
