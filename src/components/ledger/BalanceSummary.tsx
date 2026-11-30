import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatPaiseAsRupees } from "@/lib/money/money";
import type { PayerBalance } from "@/lib/money/ledger";

interface BalanceSummaryProps {
  balances: PayerBalance[];
}

export function BalanceSummary({ balances }: BalanceSummaryProps) {
  if (balances.length === 0) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-muted-foreground">
          Abhi tak koi saved payer nahi hai. Bolkar ya type karke apna pehla kaam darj karein.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {balances.map((balance) => {
        const isOwed = balance.outstandingPaise > 0;
        const isSettled = balance.outstandingPaise === 0;
        return (
          <Card key={balance.payerId}>
            <CardHeader className="pb-1">
              <CardTitle className="text-base">{balance.payerName}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted-foreground">
                  {isSettled ? "Hisaab barabar" : isOwed ? "Baaki (outstanding)" : "Zyada mila hai"}
                </span>
                <span className="text-2xl font-bold">
                  {formatPaiseAsRupees(Math.abs(balance.outstandingPaise))}
                </span>
              </div>
              <div className="flex gap-2 text-xs text-muted-foreground">
                <Badge variant="neutral">Kamaya: {formatPaiseAsRupees(balance.totalEarnedPaise)}</Badge>
                <Badge variant="neutral">Mila: {formatPaiseAsRupees(balance.totalReceivedPaise)}</Badge>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
