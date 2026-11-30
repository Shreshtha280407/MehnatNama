import { describe, expect, it } from "vitest";
import { createTestDB } from "@/lib/storage/db";
import {
  commitPendingAction,
  getPayerBalanceByName,
  listPayers,
  listWorkEntries,
  resetAllData,
} from "@/lib/storage/repository";
import type { PendingAction } from "@/types";

function makePendingAction(overrides: Partial<PendingAction> = {}): PendingAction {
  return {
    operationId: "op-test-1",
    actionType: "CREATE_WORK_ENTRY",
    proposedFields: {
      payerName: "Sharma Garments",
      quantity: 16,
      ratePaise: 2200,
      paymentAmountPaise: 15000,
      workDate: "2026-11-30",
      workType: "Stitching",
      unit: "pieces",
    },
    missingFields: [],
    state: "AWAITING_CONFIRMATION",
    createdAt: "2026-11-30T10:00:00.000Z",
    ...overrides,
  };
}

let dbCounter = 0;
function freshDB() {
  dbCounter += 1;
  return createTestDB(`mehnatnama-test-${dbCounter}`);
}

describe("storage: committing a work entry", () => {
  it("creates the payer, work entry, and payment transaction atomically", async () => {
    const db = freshDB();
    const result = await commitPendingAction(db, makePendingAction(), []);
    expect(result.alreadyCommitted).toBe(false);

    const payers = await listPayers(db);
    expect(payers).toHaveLength(1);
    expect(payers[0].displayName).toBe("Sharma Garments");

    const entries = await listWorkEntries(db);
    expect(entries).toHaveLength(1);
    expect(entries[0].grossEarnedPaise).toBe(35200);
    expect(entries[0].status).toBe("CONFIRMED");

    const balance = await getPayerBalanceByName(db, "Sharma Garments");
    expect(balance?.outstandingPaise).toBe(20200);
  });

  it("reuses an existing payer instead of creating a duplicate", async () => {
    const db = freshDB();
    await commitPendingAction(db, makePendingAction({ operationId: "op-1" }), []);
    await commitPendingAction(
      db,
      makePendingAction({
        operationId: "op-2",
        proposedFields: { payerName: "Sharma Garments", quantity: 5, ratePaise: 1000 },
      }),
      [],
    );
    const payers = await listPayers(db);
    expect(payers).toHaveLength(1);
  });
});

describe("storage: idempotent confirmation", () => {
  it("does not create a duplicate record for a repeated operationId", async () => {
    const db = freshDB();
    const action = makePendingAction();
    const first = await commitPendingAction(db, action, []);
    const second = await commitPendingAction(db, action, []);

    expect(first.alreadyCommitted).toBe(false);
    expect(second.alreadyCommitted).toBe(true);

    const entries = await listWorkEntries(db);
    expect(entries).toHaveLength(1);
  });
});

describe("storage: persistence across a fresh DB handle (simulated reload)", () => {
  it("survives reopening the same named database", async () => {
    const dbName = `mehnatnama-reload-${Date.now()}`;
    const first = createTestDB(dbName);
    await commitPendingAction(first, makePendingAction(), []);
    first.close();

    const reopened = createTestDB(dbName);
    const entries = await listWorkEntries(reopened);
    expect(entries).toHaveLength(1);
    reopened.close();
  });
});

describe("storage: explicit demo-data reset", () => {
  it("clears all tables only when explicitly called", async () => {
    const db = freshDB();
    await commitPendingAction(db, makePendingAction(), []);
    expect(await listWorkEntries(db)).toHaveLength(1);

    await resetAllData(db);
    expect(await listWorkEntries(db)).toHaveLength(0);
    expect(await listPayers(db)).toHaveLength(0);
  });
});

describe("storage: payment and advance are not double counted", () => {
  it("treats payment and advance as separate, non-overlapping reductions", async () => {
    const db = freshDB();
    await commitPendingAction(
      db,
      makePendingAction({
        operationId: "op-1",
        proposedFields: {
          payerName: "Sharma Garments",
          quantity: 10,
          ratePaise: 10000,
          paymentAmountPaise: 20000,
          advanceAmountPaise: 10000,
        },
      }),
      [],
    );
    // Earned 10 x 1000 = 100000. Received = payment 20000 + advance 10000 = 30000.
    const balance = await getPayerBalanceByName(db, "Sharma Garments");
    expect(balance?.totalEarnedPaise).toBe(100000);
    expect(balance?.totalReceivedPaise).toBe(30000);
    expect(balance?.outstandingPaise).toBe(70000);
  });
});
