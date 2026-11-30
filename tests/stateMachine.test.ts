import { describe, expect, it } from "vitest";
import { reduceSaveSucceeded, reduceTranscript } from "@/lib/conversation/stateMachine";
import { INITIAL_SNAPSHOT, type ConversationContext } from "@/lib/conversation/types";
import type { InterpretationResult } from "@/lib/interpretation/types";

const EMPTY_CONTEXT: ConversationContext = {
  resolvedPayerBalance: null,
  workHistory: [],
  statement: null,
};

function result(overrides: Partial<InterpretationResult>): InterpretationResult {
  return {
    actionType: "UNKNOWN",
    proposedFields: {},
    missingFields: [],
    rawText: "",
    matchedPattern: "",
    ...overrides,
  };
}

describe("state machine: creating a pending action", () => {
  it("moves to CLARIFYING when a required field is missing", () => {
    const next = reduceTranscript(
      INITIAL_SNAPSHOT,
      result({
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: { payerName: "Sharma Garments", quantity: 18 },
        missingFields: ["ratePaise"],
      }),
      EMPTY_CONTEXT,
    );
    expect(next.state).toBe("CLARIFYING");
    expect(next.pendingAction?.missingFields).toContain("ratePaise");
  });

  it("moves to AWAITING_CONFIRMATION when all required fields are present", () => {
    const next = reduceTranscript(
      INITIAL_SNAPSHOT,
      result({
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: { payerName: "Sharma Garments", quantity: 18, ratePaise: 2200, paymentAmountPaise: 15000 },
        missingFields: [],
      }),
      EMPTY_CONTEXT,
    );
    expect(next.state).toBe("AWAITING_CONFIRMATION");
    expect(next.assistantMessage).toContain("₹396");
    expect(next.assistantMessage).toContain("₹246");
  });
});

describe("state machine: corrections only change the targeted field", () => {
  it("updates quantity without touching payer, rate, or payment", () => {
    const afterCreate = reduceTranscript(
      INITIAL_SNAPSHOT,
      result({
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: { payerName: "Sharma Garments", quantity: 18, ratePaise: 2200, paymentAmountPaise: 15000 },
        missingFields: [],
      }),
      EMPTY_CONTEXT,
    );

    const afterCorrection = reduceTranscript(
      afterCreate,
      result({ actionType: "CORRECT_PENDING_ACTION", proposedFields: { quantity: 16 } }),
      EMPTY_CONTEXT,
    );

    expect(afterCorrection.pendingAction?.proposedFields).toEqual({
      payerName: "Sharma Garments",
      quantity: 16,
      ratePaise: 2200,
      paymentAmountPaise: 15000,
    });
    expect(afterCorrection.state).toBe("AWAITING_CONFIRMATION");
    expect(afterCorrection.assistantMessage).toContain("₹352");
    expect(afterCorrection.assistantMessage).toContain("₹202");
  });

  it("records a correction event with before/after values", () => {
    const afterCreate = reduceTranscript(
      INITIAL_SNAPSHOT,
      result({
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: { payerName: "Sharma Garments", quantity: 18, ratePaise: 2200 },
        missingFields: [],
      }),
      EMPTY_CONTEXT,
    );
    const afterCorrection = reduceTranscript(
      afterCreate,
      result({ actionType: "CORRECT_PENDING_ACTION", proposedFields: { quantity: 16 } }),
      EMPTY_CONTEXT,
    );
    expect(afterCorrection.pendingCorrections).toHaveLength(1);
    expect(afterCorrection.pendingCorrections[0]).toMatchObject({
      field: "quantity",
      before: "18",
      after: "16",
    });
  });

  it("rejects a correction when there is no pending action", () => {
    const next = reduceTranscript(
      INITIAL_SNAPSHOT,
      result({ actionType: "CORRECT_PENDING_ACTION", proposedFields: { quantity: 16 } }),
      EMPTY_CONTEXT,
    );
    expect(next.pendingAction).toBeNull();
  });
});

describe("state machine: confirmation gates persistence", () => {
  it("does not allow confirming an action with missing fields", () => {
    const clarifying = reduceTranscript(
      INITIAL_SNAPSHOT,
      result({
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: { payerName: "Sharma Garments", quantity: 18 },
        missingFields: ["ratePaise"],
      }),
      EMPTY_CONTEXT,
    );
    const afterConfirmAttempt = reduceTranscript(
      clarifying,
      result({ actionType: "CONFIRM_ACTION" }),
      EMPTY_CONTEXT,
    );
    expect(afterConfirmAttempt.state).toBe("CLARIFYING");
    expect(afterConfirmAttempt.pendingAction).not.toBeNull();
  });

  it("moves a complete pending action to SAVING on confirmation", () => {
    const awaiting = reduceTranscript(
      INITIAL_SNAPSHOT,
      result({
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: { payerName: "Sharma Garments", quantity: 18, ratePaise: 2200 },
        missingFields: [],
      }),
      EMPTY_CONTEXT,
    );
    const saving = reduceTranscript(awaiting, result({ actionType: "CONFIRM_ACTION" }), EMPTY_CONTEXT);
    expect(saving.state).toBe("SAVING");
  });

  it("ignores further transcripts while already SAVING (duplicate-confirmation guard)", () => {
    const awaiting = reduceTranscript(
      INITIAL_SNAPSHOT,
      result({
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: { payerName: "Sharma Garments", quantity: 18, ratePaise: 2200 },
        missingFields: [],
      }),
      EMPTY_CONTEXT,
    );
    const saving = reduceTranscript(awaiting, result({ actionType: "CONFIRM_ACTION" }), EMPTY_CONTEXT);
    const secondConfirm = reduceTranscript(saving, result({ actionType: "CONFIRM_ACTION" }), EMPTY_CONTEXT);
    expect(secondConfirm).toBe(saving);
  });

  it("a confirm with no pending action is a harmless no-op", () => {
    const next = reduceTranscript(INITIAL_SNAPSHOT, result({ actionType: "CONFIRM_ACTION" }), EMPTY_CONTEXT);
    expect(next.pendingAction).toBeNull();
    expect(next.state).toBe("IDLE");
  });

  it("clears the pending action after a successful save, preventing re-saves", () => {
    const awaiting = reduceTranscript(
      INITIAL_SNAPSHOT,
      result({
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: { payerName: "Sharma Garments", quantity: 18, ratePaise: 2200 },
        missingFields: [],
      }),
      EMPTY_CONTEXT,
    );
    const saving = reduceTranscript(awaiting, result({ actionType: "CONFIRM_ACTION" }), EMPTY_CONTEXT);
    const succeeded = reduceSaveSucceeded(saving, "18 pieces Stitching — ₹396 save ho gaya.");
    expect(succeeded.state).toBe("SUCCESS");
    expect(succeeded.pendingAction).toBeNull();

    const afterAnotherConfirm = reduceTranscript(succeeded, result({ actionType: "CONFIRM_ACTION" }), EMPTY_CONTEXT);
    expect(afterAnotherConfirm.pendingAction).toBeNull();
  });
});

describe("state machine: cancellation never mutates saved records", () => {
  it("discards the pending action without saving", () => {
    const awaiting = reduceTranscript(
      INITIAL_SNAPSHOT,
      result({
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: { payerName: "Sharma Garments", quantity: 18, ratePaise: 2200 },
        missingFields: [],
      }),
      EMPTY_CONTEXT,
    );
    const cancelled = reduceTranscript(awaiting, result({ actionType: "CANCEL_ACTION" }), EMPTY_CONTEXT);
    expect(cancelled.pendingAction).toBeNull();
    expect(cancelled.state).toBe("IDLE");
  });
});

describe("state machine: unknown input", () => {
  it("asks the user to repeat instead of erroring out", () => {
    const next = reduceTranscript(INITIAL_SNAPSHOT, result({ actionType: "UNKNOWN" }), EMPTY_CONTEXT);
    expect(next.state).toBe("IDLE");
    expect(next.assistantMessage).toMatch(/samajh nahi/i);
  });
});
