import { cn } from "@/lib/utils";
import { formatPaiseAsRupees, type Paise } from "@/lib/money/money";

interface MoneyProps {
  paise: Paise;
  /** "display" renders the large 40-56px figure used for headline totals. */
  size?: "sm" | "base" | "lg" | "display";
  className?: string;
  /** Renders the absolute value — the caller is responsible for labelling direction (e.g. "due" vs "overpaid"). */
  absolute?: boolean;
}

const SIZE_CLASS: Record<NonNullable<MoneyProps["size"]>, string> = {
  sm: "text-sm",
  base: "text-base",
  lg: "text-2xl",
  display: "text-[40px] leading-none sm:text-[56px]",
};

/**
 * The single place money is rendered as text: always the existing
 * formatPaiseAsRupees (en-IN grouping, exact paise, never a float), always
 * tabular-nums so digits don't jitter as they update.
 */
export function Money({ paise, size = "base", className, absolute = false }: MoneyProps) {
  const value = absolute ? Math.abs(paise) : paise;
  return (
    <span className={cn("tabular-money font-display font-bold", SIZE_CLASS[size], className)}>
      {formatPaiseAsRupees(value)}
    </span>
  );
}
