import { describe, expect, it } from "vitest";
import { interpretTranscript } from "@/lib/interpretation/interpreter";
import type { InterpretationContext } from "@/lib/interpretation/types";
import { reduceTranscript } from "@/lib/conversation/stateMachine";
import { INITIAL_SNAPSHOT, type ConversationContext } from "@/lib/conversation/types";
import type { Payer, PendingAction } from "@/types";

const REFERENCE_DATE = new Date("2026-11-30T10:00:00");
const EMPTY_CONTEXT: ConversationContext = { resolvedPayerBalance: null, workHistory: [], statement: null };

function baseContext(overrides: Partial<InterpretationContext> = {}): InterpretationContext {
  return { knownPayers: [], pendingAction: null, referenceDate: REFERENCE_DATE, ...overrides };
}

describe("B3: a missing-rate follow-up answer merges into the existing pending action", () => {
  const pendingAction: PendingAction = {
    operationId: "op-1",
    actionType: "CREATE_WORK_ENTRY",
    proposedFields: { payerName: "Sharma", quantity: 18, workType: "Stitching", unit: "pieces" },
    missingFields: ["ratePaise"],
    state: "AWAITING_CONFIRMATION",
    createdAt: "2026-11-30T10:00:00.000Z",
  };

  it("the interpreter classifies the short answer as a correction to merge, not a new entry", () => {
    const result = interpretTranscript("22 rupaye per piece.", baseContext({ pendingAction }));
    expect(result.actionType).toBe("CORRECT_PENDING_ACTION");
    expect(result.proposedFields).toEqual({ ratePaise: 2200 });
  });

  it("the state machine keeps quantity and payer, and clears the missing field", () => {
    const interpretation = interpretTranscript("22 rupaye per piece.", baseContext({ pendingAction }));
    const afterCreate = reduceTranscript(
      { ...INITIAL_SNAPSHOT, state: "CLARIFYING", pendingAction },
      interpretation,
      EMPTY_CONTEXT,
    );
    expect(afterCreate.pendingAction?.proposedFields).toEqual({
      payerName: "Sharma",
      quantity: 18,
      workType: "Stitching",
      unit: "pieces",
      ratePaise: 2200,
    });
    expect(afterCreate.pendingAction?.missingFields).toEqual([]);
    expect(afterCreate.state).toBe("AWAITING_CONFIRMATION");
  });

  it("a bare numeric answer ('22') also works when rate is the only missing numeric field", () => {
    const result = interpretTranscript("22", baseContext({ pendingAction }));
    expect(result.actionType).toBe("CORRECT_PENDING_ACTION");
    expect(result.proposedFields).toEqual({ ratePaise: 2200 });
  });
});

describe("B3: a missing-payer follow-up answer merges into the existing pending action", () => {
  const pendingAction: PendingAction = {
    operationId: "op-2",
    actionType: "CREATE_WORK_ENTRY",
    proposedFields: { quantity: 18, ratePaise: 2200, workType: "Piece work", unit: "pieces" },
    missingFields: ["payerName"],
    state: "AWAITING_CONFIRMATION",
    createdAt: "2026-11-30T10:00:00.000Z",
  };

  it("a bare payer name (no connector word) resolves the missing field", () => {
    const result = interpretTranscript("Sharma Garments.", baseContext({ pendingAction }));
    expect(result.actionType).toBe("CORRECT_PENDING_ACTION");
    expect(result.proposedFields.payerName).toBe("Sharma Garments");
  });

  it("merging preserves quantity and rate exactly, changing only the payer", () => {
    const interpretation = interpretTranscript("Sharma Garments.", baseContext({ pendingAction }));
    const next = reduceTranscript(
      { ...INITIAL_SNAPSHOT, state: "CLARIFYING", pendingAction },
      interpretation,
      EMPTY_CONTEXT,
    );
    expect(next.pendingAction?.proposedFields.quantity).toBe(18);
    expect(next.pendingAction?.proposedFields.ratePaise).toBe(2200);
    expect(next.pendingAction?.proposedFields.payerName).toBe("Sharma Garments");
    expect(next.state).toBe("AWAITING_CONFIRMATION");
  });

  it("resolves to a known payer's id when the name matches an existing payer", () => {
    const knownPayer: Payer = { id: "p1", displayName: "Sharma Garments", createdAt: "2026-11-01" };
    const result = interpretTranscript(
      "Sharma Garments",
      baseContext({ pendingAction, knownPayers: [knownPayer] }),
    );
    expect(result.proposedFields.payerId).toBe("p1");
  });
});

describe("B3: guardrails", () => {
  it("does not treat 'cancel karo' as a payer-name answer", () => {
    const pendingAction: PendingAction = {
      operationId: "op-3",
      actionType: "CREATE_WORK_ENTRY",
      proposedFields: { quantity: 18, ratePaise: 2200 },
      missingFields: ["payerName"],
      state: "AWAITING_CONFIRMATION",
      createdAt: "2026-11-30T10:00:00.000Z",
    };
    const result = interpretTranscript("Nahi, cancel karo.", baseContext({ pendingAction }));
    expect(result.actionType).toBe("CANCEL_ACTION");
  });

  it("does not guess which of two missing numeric fields a bare number answers", () => {
    const pendingAction: PendingAction = {
      operationId: "op-4",
      actionType: "CREATE_WORK_ENTRY",
      proposedFields: { payerName: "Sharma Garments" },
      missingFields: ["quantity", "ratePaise"],
      state: "AWAITING_CONFIRMATION",
      createdAt: "2026-11-30T10:00:00.000Z",
    };
    const result = interpretTranscript("22", baseContext({ pendingAction }));
    // Ambiguous — must not silently assign 22 to both quantity and rate.
    expect(result.actionType).not.toBe("CORRECT_PENDING_ACTION");
  });

  it("a full new sentence describing different work starts a fresh action instead of being absorbed", () => {
    const pendingAction: PendingAction = {
      operationId: "op-5",
      actionType: "CREATE_WORK_ENTRY",
      proposedFields: { payerName: "Sharma", quantity: 18, workType: "Stitching" },
      missingFields: ["ratePaise"],
      state: "AWAITING_CONFIRMATION",
      createdAt: "2026-11-30T10:00:00.000Z",
    };
    const result = interpretTranscript(
      "Aaj Ramesh ke 10 pieces kadhai kiye, 15 rupaye per piece.",
      baseContext({ pendingAction }),
    );
    expect(result.proposedFields.payerName).toBe("Ramesh");
    expect(result.proposedFields.quantity).toBe(10);
  });
});
