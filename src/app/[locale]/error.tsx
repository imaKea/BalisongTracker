"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="site-container flex min-h-[60dvh] max-w-md flex-col items-center justify-center py-10 text-center">
      <span className="inline-flex items-center gap-2 rounded-full border border-danger/40 bg-danger/10 px-4 py-1.5 font-mono text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-danger">
        Error
      </span>
      <h1 className="display-section mt-4 text-foreground">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        An unexpected error occurred. Please try again.
      </p>
      <Button onClick={reset} className="mt-6">
        Try again
      </Button>
    </div>
  );
}
