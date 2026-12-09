"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

const VIEWPORT = { once: true, margin: "0px 0px -60px 0px" } as const;
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Fades a block in as it enters the viewport, once. Falls back to plain
 * markup when the visitor prefers reduced motion.
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={cn(className)}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.38, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Same animation, rendered as a <section> so it can replace section tags. */
export function RevealSection({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();

  if (reduce) {
    return <section className={className}>{children}</section>;
  }

  return (
    <motion.section
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.38, ease: EASE, delay }}
    >
      {children}
    </motion.section>
  );
}
