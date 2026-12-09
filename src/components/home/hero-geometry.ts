/** Shared geometry for the hero balisong illustration. */
export const OPEN_ANGLE = -14;

/** Pin of the free (safe) handle, offset from the knife centre line. */
export const FREE_HANDLE_X = -11;

/** Handle outline in local space: pin at (0,0), handle pointing down. */
export const HANDLE_PATH =
  "M 0 4 C 6 4 9.5 9 9.5 16 L 9.5 100 C 9.5 108 5 113 0 113 C -5 113 -9.5 108 -9.5 100 L -9.5 16 C -9.5 9 -6 4 0 4 Z";

/** Positions of the free handle while opening: 180° is folded shut. */
export const GHOST_FRAMES = [
  { angle: 150, opacity: 0.1 },
  { angle: 105, opacity: 0.16 },
  { angle: 55, opacity: 0.24 },
] as const;

/** Where that handle's tip sat in each frame, for the motion arc. */
export const TIP_DOTS = [
  { x: 220, y: 229, opacity: 0.35 },
  { x: 189, y: 301, opacity: 0.5 },
  { x: 224, y: 379, opacity: 0.7 },
  { x: 315, y: 401, opacity: 0.9 },
] as const;
