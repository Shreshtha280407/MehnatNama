import { describe, expect, it } from "vitest";
import { interpretTranscript } from "@/lib/interpretation/interpreter";
import type { InterpretationContext } from "@/lib/interpretation/types";
import { reduceTranscript } from "@/lib/conversation/stateMachine";
import { INITIAL_SNAPSHOT, type ConversationContext } from "@/lib/conversation/types";
import type { PendingAction } from "@/types";

const REFERENCE_DATE = new Date("2026-11-30T10:00:00");
const EMPTY_CONTEXT: ConversationContext = { resolvedPayerBalance: null, workHistory: [], statement: null };

function baseContext(overrides: Partial<InterpretationContext> = {}): InterpretationContext {
  return { knownPayers: [], pendingAction: null, referenceDate: REFERENCE_DATE, ...overrides };
}

const COMPLETE_PENDING_ACTION: PendingAction = {
  operationId: "op-1",
  actionType: "CREATE_WORK_ENTRY",
  proposedFields: { payerName: "Sharma Garments", quantity: 16, ratePaise: 2200 },
  missingFields: [],
  state: "AWAITING_CONFIRMATION",
  createdAt: "2026-11-30T10:00:00.000Z",
};

describe("B4: confirmation detection is restricted to unambiguous phrases", () => {
  it("'Haan, save karo.' confirms", () => {
    const result = interpretTranscript("Haan, save karo.", baseContext({ pendingAction: COMPLETE_PENDING_ACTION }));
    expect(result.actionType).toBe("CONFIRM_ACTION");
  });

  it("'Nahi, cancel karo.' cancels, not confirms", () => {
    const result = interpretTranscript("Nahi, cancel karo.", baseContext({ pendingAction: COMPLETE_PENDING_ACTION }));
    expect(result.actionType).toBe("CANCEL_ACTION");
  });

  it("'Mera hisaab banao.' generates a statement, not a confirmation", () => {
    const result = interpretTranscript("Mera hisaab banao.", baseContext({ pendingAction: COMPLETE_PENDING_ACTION }));
    expect(result.actionType).toBe("GENERATE_STATEMENT");
  });

  it("'Payment karo.' must NOT confirm a pending entry", () => {
    const result = interpretTranscript("Payment karo.", baseContext({ pendingAction: COMPLETE_PENDING_ACTION }));
    expect(result.actionType).not.toBe("CONFIRM_ACTION");
  });

  it("a longer sentence that merely contains 'haan' must not accidentally save", () => {
    const result = interpretTranscript(
      "Haan maine kaam kiya tha lekin abhi mujhe thoda aur sochna hai",
      baseContext({ pendingAction: COMPLETE_PENDING_ACTION }),
    );
    expect(result.actionType).not.toBe("CONFIRM_ACTION");
  });

  it("bare 'karo' alone, without an affirmative or explicit save/confirm word, does not confirm", () => {
    const result = interpretTranscript("Karo.", baseContext({ pendingAction: COMPLETE_PENDING_ACTION }));
    expect(result.actionType).not.toBe("CONFIRM_ACTION");
  });

  it("'Save karo.' alone (no 'haan') still confirms via the explicit save word", () => {
    const result = interpretTranscript("Save karo.", baseContext({ pendingAction: COMPLETE_PENDING_ACTION }));
    expect(result.actionType).toBe("CONFIRM_ACTION");
  });

  it("a confirmation without a pending action cannot mutate storage", () => {
    const interpretation = interpretTranscript("Haan save karo.", baseContext({ pendingAction: null }));
    expect(interpretation.actionType).toBe("CONFIRM_ACTION");
    const next = reduceTranscript(INITIAL_SNAPSHOT, interpretation, EMPTY_CONTEXT);
    expect(next.pendingAction).toBeNull();
    expect(next.state).not.toBe("SAVING");
  });
});
