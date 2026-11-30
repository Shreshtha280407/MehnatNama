import { describe, expect, it } from "vitest";
import { createTestDB } from "@/lib/storage/db";
import {
  commitPendingAction,
  createDisputeFlag,
  listDisputeFlags,
  listWorkEntries,
  resolveDisputeFlag,
} from "@/lib/storage/repository";
import type { PendingAction } from "@/types";

function makePendingAction(overrides: Partial<PendingAction> = {}): PendingAction {
  return {
    operationId: "op-1",
    actionType: "CREATE_WORK_ENTRY",
    proposedFields: {
      payerName: "Sharma Garments",
      quantity: 16,
      ratePaise: 2200,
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

let counter = 0;
function freshDB() {
  counter += 1;
  return createTestDB(`mehnatnama-dispute-test-${counter}`);
}

describe("D2: dispute flags never change the underlying confirmed record", () => {
  it("creates an OPEN dispute flag referencing the work entry", async () => {
    const db = freshDB();
    await commitPendingAction(db, makePendingAction(), []);
    const [entry] = await listWorkEntries(db);

    const flag = await createDisputeFlag(db, entry.id, "Rate was supposed to be 25, not 22");
    expect(flag.status).toBe("OPEN");
    expect(flag.relatedRecordId).toBe(entry.id);

    const flags = await listDisputeFlags(db);
    expect(flags).toHaveLength(1);
  });

  it("does not alter the work entry's quantity, rate, or earned amount", async () => {
    const db = freshDB();
    await commitPendingAction(db, makePendingAction(), []);
    const [before] = await listWorkEntries(db);

    await createDisputeFlag(db, before.id, "Payer disputes the quantity");

    const [after] = await listWorkEntries(db);
    expect(after.quantity).toBe(before.quantity);
    expect(after.ratePaise).toBe(before.ratePaise);
    expect(after.grossEarnedPaise).toBe(before.grossEarnedPaise);
  });

  it("rejects an empty dispute reason", async () => {
    const db = freshDB();
    await commitPendingAction(db, makePendingAction(), []);
    const [entry] = await listWorkEntries(db);
    await expect(createDisputeFlag(db, entry.id, "   ")).rejects.toThrow();
  });

  it("resolveDisputeFlag marks the flag RESOLVED without touching the record", async () => {
    const db = freshDB();
    await commitPendingAction(db, makePendingAction(), []);
    const [entry] = await listWorkEntries(db);
    const flag = await createDisputeFlag(db, entry.id, "Quantity disagreement");

    await resolveDisputeFlag(db, flag.id);

    const [updatedFlag] = await listDisputeFlags(db);
    expect(updatedFlag.status).toBe("RESOLVED");

    const [entryAfter] = await listWorkEntries(db);
    expect(entryAfter.grossEarnedPaise).toBe(entry.grossEarnedPaise);
  });
});
