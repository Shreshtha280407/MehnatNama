import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Every filled variant uses --chip-ink (black) text, never white — measured
 * against WCAG AA on this palette, white fails contrast on all of these
 * bright backgrounds (see tokens.css). Surface uses --ink (themed). Ghost
 * is deliberately plain — no hard-shadow press treatment — for quiet
 * secondary actions like "Cancel" or "Discard draft".
 */
export const buttonVariants = cva(
  "font-display inline-flex items-center justify-center gap-2 rounded-[var(--radius)] font-bold uppercase tracking-wide disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        primary: "press bg-primary text-chip-ink",
        accent: "press bg-accent text-chip-ink",
        surface: "press bg-surface text-ink",
        danger: "press bg-danger text-chip-ink",
        ghost: "bg-transparent text-ink underline-offset-4 hover:underline",
      },
      size: {
        default: "h-12 px-5 text-sm",
        lg: "h-16 px-8 text-base",
        sm: "h-11 px-4 text-xs",
        icon: "h-14 w-14",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  ),
);
Button.displayName = "Button";
