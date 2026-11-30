import type { MoneyTransaction, Payer, WorkEntry } from "@/types";
import { computeOutstandingPaise, sumPaise, type Paise } from "./money";

export interface PayerBalance {
  payerId: string;
  payerName: string;
  totalEarnedPaise: Paise;
  totalReceivedPaise: Paise;
  outstandingPaise: Paise;
  workEntryCount: number;
  transactionCount: number;
}

/** Only CONFIRMED work entries count toward earnings; a cancelled/pending entry never does. */
export function computePayerBalance(
  payer: Payer,
  workEntries: WorkEntry[],
  transactions: MoneyTransaction[],
): PayerBalance {
  const confirmedEntries = workEntries.filter(
    (entry) => entry.payerId === payer.id && entry.status === "CONFIRMED",
  );
  const payerTransactions = transactions.filter((t) => t.payerId === payer.id);

  const totalEarnedPaise = sumPaise(
    confirmedEntries.map((entry) => entry.grossEarnedPaise),
  );
  const totalReceivedPaise = sumPaise(
    payerTransactions.map((t) => t.amountPaise),
  );

  return {
    payerId: payer.id,
    payerName: payer.displayName,
    totalEarnedPaise,
    totalReceivedPaise,
    outstandingPaise: computeOutstandingPaise(totalEarnedPaise, totalReceivedPaise),
    workEntryCount: confirmedEntries.length,
    transactionCount: payerTransactions.length,
  };
}

export function computeAllBalances(
  payers: Payer[],
  workEntries: WorkEntry[],
  transactions: MoneyTransaction[],
): PayerBalance[] {
  return payers.map((payer) => computePayerBalance(payer, workEntries, transactions));
}

export interface Statement {
  generatedAt: string;
  balances: PayerBalance[];
  grandTotalEarnedPaise: Paise;
  grandTotalReceivedPaise: Paise;
  grandTotalOutstandingPaise: Paise;
  lineItems: StatementLineItem[];
}

export interface StatementLineItem {
  id: string;
  payerId: string;
  date: string;
  payerName: string;
  description: string;
  amountPaise: Paise;
  kind: "WORK" | "PAYMENT" | "ADVANCE";
}

export function buildStatement(
  payers: Payer[],
  workEntries: WorkEntry[],
  transactions: MoneyTransaction[],
  generatedAt: string,
): Statement {
  const balances = computeAllBalances(payers, workEntries, transactions);
  const payerNameById = new Map(payers.map((p) => [p.id, p.displayName]));

  const workLines: StatementLineItem[] = workEntries
    .filter((entry) => entry.status === "CONFIRMED")
    .map((entry) => ({
      id: entry.id,
      payerId: entry.payerId,
      date: entry.workDate,
      payerName: payerNameById.get(entry.payerId) ?? "Unknown",
      description: `${entry.quantity} ${entry.unit} x ${entry.workType}`,
      amountPaise: entry.grossEarnedPaise,
      kind: "WORK" as const,
    }));

  const transactionLines: StatementLineItem[] = transactions.map((t) => ({
    id: t.id,
    payerId: t.payerId,
    date: t.transactionDate,
    payerName: payerNameById.get(t.payerId) ?? "Unknown",
    description: t.notes || (t.type === "ADVANCE" ? "Advance received" : "Payment received"),
    amountPaise: t.amountPaise,
    kind: t.type === "ADVANCE" ? ("ADVANCE" as const) : ("PAYMENT" as const),
  }));

  const lineItems = [...workLines, ...transactionLines].sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  return {
    generatedAt,
    balances,
    grandTotalEarnedPaise: sumPaise(balances.map((b) => b.totalEarnedPaise)),
    grandTotalReceivedPaise: sumPaise(balances.map((b) => b.totalReceivedPaise)),
    grandTotalOutstandingPaise: sumPaise(balances.map((b) => b.outstandingPaise)),
    lineItems,
  };
}
