import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatPaiseAsRupees } from "@/lib/money/money";
import { formatDateForDisplay } from "@/lib/dates/dates";
import { buildStatement } from "@/lib/money/ledger";
import type { MoneyTransaction, Payer, WorkEntry } from "@/types";

interface LedgerListProps {
  payers: Payer[];
  workEntries: WorkEntry[];
  transactions: MoneyTransaction[];
}

export function LedgerList({ payers, workEntries, transactions }: LedgerListProps) {
  const statement = buildStatement(payers, workEntries, transactions, new Date().toISOString());
  const items = [...statement.lineItems].reverse();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Saved Work Ledger</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-muted-foreground">Abhi tak koi saved entry nahi hai.</p>
        ) : (
          <div className="overflow-x-auto">
            <ul className="flex flex-col divide-y divide-border">
              {items.map((item, index) => (
                <li key={index} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">{item.payerName}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDateForDisplay(item.date)} · {item.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <Badge
                      variant={item.kind === "WORK" ? "primary" : item.kind === "ADVANCE" ? "warning" : "success"}
                    >
                      {item.kind === "WORK" ? "Kaam" : item.kind === "ADVANCE" ? "Advance" : "Payment"}
                    </Badge>
                    <span className="font-semibold">{formatPaiseAsRupees(item.amountPaise)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
