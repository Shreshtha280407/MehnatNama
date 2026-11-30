import { describe, expect, it } from "vitest";
import { createTestDB } from "@/lib/storage/db";
import { commitPendingAction, listWorkEntries, resetAllData } from "@/lib/storage/repository";
import type { PendingAction } from "@/types";

function makePendingAction(overrides: Partial<PendingAction> = {}): PendingAction {
  return {
    operationId: "op-real-1",
    actionType: "CREATE_WORK_ENTRY",
    proposedFields: {
      payerName: "Real Employer",
      quantity: 10,
      ratePaise: 1000,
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

describe("B2 regression: demo data lives in a separate database from real records", () => {
  it("resetting the demo database never touches the real database's records", async () => {
    const realDB = createTestDB(`mehnatnama-real-${Date.now()}`);
    const demoDB = createTestDB(`mehnatnama-demo-${Date.now()}`);

    // A real, confirmed work entry.
    await commitPendingAction(realDB, makePendingAction(), []);
    expect(await listWorkEntries(realDB)).toHaveLength(1);

    // Scripted demo activity writes into the demo database only.
    await commitPendingAction(
      demoDB,
      makePendingAction({
        operationId: "op-demo-1",
        proposedFields: { payerName: "Sharma Garments", quantity: 16, ratePaise: 2200 },
      }),
      [],
    );
    expect(await listWorkEntries(demoDB)).toHaveLength(1);

    // Clearing the demo ledger must never affect the real one.
    await resetAllData(demoDB);
    expect(await listWorkEntries(demoDB)).toHaveLength(0);
    expect(await listWorkEntries(realDB)).toHaveLength(1);

    realDB.close();
    demoDB.close();
  });

  it("the two databases are genuinely distinct Dexie instances", () => {
    const a = createTestDB("mehnatnama-distinct-a");
    const b = createTestDB("mehnatnama-distinct-b");
    expect(a.name).not.toBe(b.name);
    a.close();
    b.close();
  });
});
