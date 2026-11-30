import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Money } from "@/components/ui/money";
import { AlertCircle, CheckCircle2, Wallet } from "lucide-react";
import type { PayerBalance } from "@/lib/money/ledger";

interface PayersListProps {
  balances: PayerBalance[];
}

export function PayersList({ balances }: PayersListProps) {
  if (balances.length === 0) {
    return (
      <Card>
        <div className="p-5 text-center text-ink-secondary">
          No saved entries yet. Add your work in New entry, check the details, then press Save entry.
        </div>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-bold">Saved accounts / खाते</h2>
      <ul className="flex flex-col gap-3">
        {balances.map((balance) => {
          const isDue = balance.outstandingPaise > 0;
          const isSettled = balance.outstandingPaise === 0;
          return (
            <li key={balance.payerId}>
              <Link href={`/app/records/${balance.payerId}`} className="block">
                <Card interactive className="flex flex-row items-center justify-between gap-3 p-4">
                  <span className="font-bold">{balance.payerName}</span>
                  <span className="flex items-center gap-2">
                    <Chip
                      variant={isSettled ? "accent" : isDue ? "warning" : "info"}
                      icon={
                        isSettled ? (
                          <CheckCircle2 size={12} aria-hidden="true" />
                        ) : isDue ? (
                          <Wallet size={12} aria-hidden="true" />
                        ) : (
                          <AlertCircle size={12} aria-hidden="true" />
                        )
                      }
                    >
                      {isSettled ? "Settled" : isDue ? "Due" : "Overpaid"}
                    </Chip>
                    <Money paise={balance.outstandingPaise} absolute size="lg" />
                  </span>
                </Card>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
