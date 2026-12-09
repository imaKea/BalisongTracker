import type { ReactNode } from "react";

/**
 * Remounts on every navigation. The wrapper only carries the route-level
 * entrance animation; it renders children immediately so navigation is not
 * delayed. Motion is cancelled under `prefers-reduced-motion`.
 */
export default function LocaleTemplate({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
