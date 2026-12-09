import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-medium leading-5 tracking-wide transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-on-primary",
        secondary:
          "border-outline bg-surface-raised text-muted-foreground",
        outline:
          "border-outline bg-transparent text-foreground",
        warning:
          "border-transparent bg-warning text-on-warning",
        danger:
          "border-transparent bg-danger font-mono font-semibold uppercase tracking-[0.08em] text-on-danger",
        success:
          "border-transparent bg-success text-on-success",
        info:
          "border-transparent bg-info text-on-info",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
