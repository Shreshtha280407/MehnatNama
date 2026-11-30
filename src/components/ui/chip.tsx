import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Status chips. Colour is never the only signal — every chip carries a
 * text label and an icon, so the meaning survives for a colour-blind
 * reader, a greyscale printout, or someone who turns icons off.
 */
const chipVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[var(--radius)] border-[length:var(--border-width)] border-border-color px-3 py-1 text-xs font-bold uppercase tracking-wide",
  {
    variants: {
      variant: {
        neutral: "bg-surface text-ink",
        primary: "bg-primary text-chip-ink",
        accent: "bg-accent text-chip-ink",
        warning: "bg-warning text-chip-ink",
        danger: "bg-danger text-chip-ink",
        info: "bg-info text-chip-ink",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

export interface ChipProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof chipVariants> {
  /** Required: a status chip is never colour/icon-only — it always names itself too. */
  icon?: React.ReactNode;
}

export function Chip({ className, variant, icon, children, ...props }: ChipProps) {
  return (
    <span className={cn(chipVariants({ variant }), className)} {...props}>
      {icon}
      {children}
    </span>
  );
}
