import { Card, CardContent } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Money } from "@/components/ui/money";
import { CheckCircle2, Wallet } from "lucide-react";
import type { PayerBalance } from "@/lib/money/ledger";

interface TotalOutstandingCardProps {
  balances: PayerBalance[];
}

/**
 * Sums ONLY the positive outstanding balances (money owed TO the worker).
 * Never nets a payer who still owes money against one who was overpaid —
 * that would hide the first debt under a misleadingly smaller (or zero)
 * total. An overpaid payer is called out separately, never folded in.
 */
export function TotalOutstandingCard({ balances }: TotalOutstandingCardProps) {
  const due = balances.filter((b) => b.outstandingPaise > 0);
  const overpaid = balances.filter((b) => b.outstandingPaise < 0);
  const totalDuePaise = due.reduce((sum, b) => sum + b.outstandingPaise, 0);

  return (
    <Card large>
      <CardContent className="flex flex-col gap-2 pt-5">
        {due.length === 0 ? (
          <Chip variant="accent" icon={<CheckCircle2 size={14} aria-hidden="true" />}>
            All settled / हिसाब बराबर
          </Chip>
        ) : (
          <Chip variant="warning" icon={<Wallet size={14} aria-hidden="true" />}>
            Still due / बाकी रकम
          </Chip>
        )}
        <Money paise={totalDuePaise} size="display" />
        <p className="text-sm text-ink-secondary">
          {due.length === 0
            ? "No payer currently owes you money."
            : `Across ${due.length} payer${due.length > 1 ? "s" : ""}.`}
          {overpaid.length > 0 &&
            ` ${overpaid.length} payer${overpaid.length > 1 ? "s" : ""} paid you more than you've earned so far.`}
        </p>
      </CardContent>
    </Card>
  );
}
