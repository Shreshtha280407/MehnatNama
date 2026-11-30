import { describe, expect, it } from "vitest";
import { buildStatement, computePayerBalance } from "@/lib/money/ledger";
import type { MoneyTransaction, Payer, WorkEntry } from "@/types";

const payer: Payer = { id: "p1", displayName: "Sharma Garments", createdAt: "2026-11-01" };

function entry(overrides: Partial<WorkEntry> = {}): WorkEntry {
  return {
    id: "e1",
    payerId: "p1",
    workDate: "2026-11-30",
    workType: "Stitching",
    quantity: 16,
    unit: "pieces",
    ratePaise: 2200,
    grossEarnedPaise: 35200,
    status: "CONFIRMED",
    createdAt: "2026-11-30",
    updatedAt: "2026-11-30",
    ...overrides,
  };
}

function transaction(overrides: Partial<MoneyTransaction> = {}): MoneyTransaction {
  return {
    id: "t1",
    payerId: "p1",
    type: "PAYMENT",
    amountPaise: 15000,
    transactionDate: "2026-11-30",
    createdAt: "2026-11-30",
    ...overrides,
  };
}

describe("ledger: computePayerBalance", () => {
  it("only counts CONFIRMED work entries", () => {
    const balance = computePayerBalance(
      payer,
      [entry({ status: "CONFIRMED" }), entry({ id: "e2", status: "PENDING", grossEarnedPaise: 99999 })],
      [],
    );
    expect(balance.totalEarnedPaise).toBe(35200);
    expect(balance.workEntryCount).toBe(1);
  });

  it("excludes CANCELLED entries from earnings", () => {
    const balance = computePayerBalance(
      payer,
      [entry({ status: "CANCELLED", grossEarnedPaise: 50000 })],
      [],
    );
    expect(balance.totalEarnedPaise).toBe(0);
  });

  it("combines payments and advances into total received", () => {
    const balance = computePayerBalance(
      payer,
      [entry()],
      [transaction({ type: "PAYMENT", amountPaise: 15000 }), transaction({ id: "t2", type: "ADVANCE", amountPaise: 5000 })],
    );
    expect(balance.totalReceivedPaise).toBe(20000);
    expect(balance.outstandingPaise).toBe(15200);
  });
});

describe("ledger: buildStatement", () => {
  it("produces line items sorted by date with grand totals", () => {
    const statement = buildStatement(
      [payer],
      [entry()],
      [transaction()],
      "2026-11-30T12:00:00.000Z",
    );
    expect(statement.lineItems).toHaveLength(2);
    expect(statement.grandTotalEarnedPaise).toBe(35200);
    expect(statement.grandTotalReceivedPaise).toBe(15000);
    expect(statement.grandTotalOutstandingPaise).toBe(20200);
  });

  it("returns an empty statement when there are no records", () => {
    const statement = buildStatement([], [], [], "2026-11-30T12:00:00.000Z");
    expect(statement.lineItems).toEqual([]);
    expect(statement.grandTotalOutstandingPaise).toBe(0);
  });
});
