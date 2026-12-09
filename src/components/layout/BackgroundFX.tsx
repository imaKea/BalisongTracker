/**
 * Purely decorative ambient layer: drifting aurora washes, the blueprint
 * grid, film grain and a scroll-progress rail. All motion is CSS-only and
 * is disabled by the global `prefers-reduced-motion` rules.
 */
export function BackgroundFX() {
  return (
    <>
      <div className="fx-layer" aria-hidden="true">
        <div className="fx-aurora fx-aurora-a" />
        <div className="fx-aurora fx-aurora-b" />
        <div className="fx-aurora fx-aurora-c" />
        <div className="fx-grid" />
      </div>
      <div className="scroll-progress" aria-hidden="true" />
    </>
  );
}
