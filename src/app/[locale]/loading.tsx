/**
 * Shown immediately when navigating to a page while its server render
 * completes, so clicks always get an instant shell instead of waiting
 * for all data before anything appears.
 */
export default function Loading() {
  return (
    <div
      className="site-container py-10 md:py-14"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="h-3 w-24 animate-pulse rounded-full bg-surface-raised" />
      <div className="mt-4 h-10 w-64 animate-pulse rounded-lg bg-surface-raised sm:w-80" />
      <div className="mt-4 h-4 w-full max-w-md animate-pulse rounded-md bg-surface-raised" />
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-48 animate-pulse rounded-xl border border-outline bg-surface" />
        <div className="h-48 animate-pulse rounded-xl border border-outline bg-surface" />
        <div className="h-48 animate-pulse rounded-xl border border-outline bg-surface" />
      </div>
    </div>
  );
}
