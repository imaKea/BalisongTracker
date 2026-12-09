import { ButterflyShape } from "@/components/shared/Butterfly";
import { cn } from "@/lib/utils";
import { GHOST_FRAMES, FREE_HANDLE_X, HANDLE_PATH, OPEN_ANGLE, TIP_DOTS } from "./hero-geometry";

/**
 * Hero illustration: a balisong held open, with the earlier frames of the
 * opening traced behind it. You hold one handle still; only the free handle
 * moves — the trail behind it is that handle, not the blade.
 */
export function HeroFlipGraphic({ className }: { className?: string }) {
  return (
    <svg
      viewBox="86 96 272 330"
      aria-hidden="true"
      focusable="false"
      className={cn("h-auto w-full text-steel", className)}
    >
      <g
        stroke="currentColor"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* arc traced by the free handle's tip */}
        <path
          d="M 220 229 A 102 102 0 0 0 315 401"
          opacity="0.28"
          strokeWidth="1.4"
          strokeDasharray="2 7"
        />

        {/* earlier positions of the free handle only */}
        {GHOST_FRAMES.map(({ angle, opacity }) => (
          <g
            key={angle}
            transform={`translate(300 300) rotate(${OPEN_ANGLE}) scale(0.9) translate(${FREE_HANDLE_X} 0) rotate(${angle})`}
            opacity={opacity}
            strokeWidth="1.4"
            strokeDasharray="5 6"
          >
            <path d={HANDLE_PATH} />
          </g>
        ))}

        {/* frame markers on that handle's path */}
        {TIP_DOTS.map(({ x, y, opacity }) => (
          <circle
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            r="2.6"
            fill="currentColor"
            stroke="none"
            opacity={opacity}
          />
        ))}

        {/* the knife, open */}
        <g transform={`translate(300 300) rotate(${OPEN_ANGLE}) scale(0.9)`}>
          <path
            d="M -6.5 0 L 6.5 0 L 9.5 14 L -9.5 14 Z"
            fill="currentColor"
            fillOpacity="0.1"
            strokeWidth="1.8"
          />

          {/* held handle: bite side, latch at the end */}
          <g transform="translate(11 0)">
            <path
              d={HANDLE_PATH}
              fill="currentColor"
              fillOpacity="0.06"
              strokeWidth="2.2"
            />
            <path d="M -3 20 L -3 100" opacity="0.32" strokeWidth="1.1" />
            <path d="M 3 20 L 3 100" opacity="0.32" strokeWidth="1.1" />
            <circle cx="0" cy="13" r="2.2" opacity="0.55" strokeWidth="1.2" />
            <path d="M -3.5 108 L 3.5 108" opacity="0.45" strokeWidth="1.2" />
            <rect
              x="-2.5"
              y="111"
              width="7"
              height="13"
              rx="2.5"
              opacity="0.7"
              strokeWidth="1.5"
            />
          </g>

          {/* free handle: same handle, no latch */}
          <g transform={`translate(${FREE_HANDLE_X} 0)`}>
            <path
              d={HANDLE_PATH}
              fill="currentColor"
              fillOpacity="0.06"
              strokeWidth="2.2"
            />
            <path d="M -3 20 L -3 100" opacity="0.32" strokeWidth="1.1" />
            <path d="M 3 20 L 3 100" opacity="0.32" strokeWidth="1.1" />
            <circle cx="0" cy="13" r="2.2" opacity="0.55" strokeWidth="1.2" />
            <path d="M -3.5 108 L 3.5 108" opacity="0.45" strokeWidth="1.2" />
          </g>

          <path
            d="M 8.5 0 L 8.5 -70 L 3.5 -87 L -0.5 -104 Q -5 -87 -6.8 -66 L -8 0 Z"
            fill="currentColor"
            fillOpacity="0.12"
            strokeWidth="2.2"
          />
          <path d="M -3 -8 Q -2.8 -58 -0.6 -88" opacity="0.4" strokeWidth="1.1" />

          <circle cx="0" cy="0" r="4.6" fill="var(--card)" strokeWidth="2" />
        </g>

        {/* butterfly: the namesake */}
        <g transform="translate(96 104) scale(0.85)">
          <g transform="rotate(-10 60 50)">
            <ButterflyShape strokeWidth={2.2} />
          </g>
        </g>
      </g>
    </svg>
  );
}
