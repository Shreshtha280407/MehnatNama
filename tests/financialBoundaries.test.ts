import { describe, expect, it } from "vitest";
import { interpretTranscript } from "@/lib/interpretation/interpreter";
import type { InterpretationContext } from "@/lib/interpretation/types";
import { normalizeTranscript } from "@/lib/interpretation/normalize";
import { reduceTranscript } from "@/lib/conversation/stateMachine";
import { INITIAL_SNAPSHOT, type ConversationContext } from "@/lib/conversation/types";
import { MAX_REASONABLE_PAISE, parseRupeesToPaise } from "@/lib/money/money";
import { createTestDB } from "@/lib/storage/db";
import { commitPendingAction } from "@/lib/storage/repository";
import type { PendingAction } from "@/types";

const REFERENCE_DATE = new Date("2026-11-30T10:00:00");
const EMPTY_CONTEXT: ConversationContext = { resolvedPayerBalance: null, workHistory: [], statement: null };

function baseContext(overrides: Partial<InterpretationContext> = {}): InterpretationContext {
  return { knownPayers: [], pendingAction: null, referenceDate: REFERENCE_DATE, ...overrides };
}

describe("B5: decimal rupee amounts parse exactly, never silently misread", () => {
  it("normalizeTranscript never strips the decimal point (22.50 must never become 2250)", () => {
    expect(normalizeTranscript("22.50 rupaye per piece")).not.toContain("2250");
    expect(normalizeTranscript("22.50 rupaye per piece")).toMatch(/^22\.5+0?\s+rupaye per piece$/);
  });

  it("'22.50 rupaye per piece' parses to exactly ₹22.50 (2250 paise), not ₹50 and not ₹2250", () => {
    const result = interpretTranscript(
      "Sharma Garments ke 10 pieces silai kiye, 22.50 rupaye per piece.",
      baseContext(),
    );
    expect(result.proposedFields.ratePaise).toBe(2250);
  });

  it("a rate correction also accepts an exact decimal", () => {
    const pendingAction: PendingAction = {
      operationId: "op-1",
      actionType: "CREATE_WORK_ENTRY",
      proposedFields: { payerName: "Sharma", quantity: 10, ratePaise: 2200 },
      missingFields: [],
      state: "AWAITING_CONFIRMATION",
      createdAt: "2026-11-30T10:00:00.000Z",
    };
    const result = interpretTranscript("Rate 22 nahi 22.50 tha.", baseContext({ pendingAction }));
    expect(result.actionType).toBe("CORRECT_PENDING_ACTION");
    expect(result.proposedFields.ratePaise).toBe(2250);
  });
});

describe("B5: malformed decimals are rejected, not guessed", () => {
  it("three or more decimal digits is not a valid currency amount", () => {
    expect(parseRupeesToPaise("22.567")).toBeNull();
  });

  it("a rate with 3 decimal digits is treated as missing, not silently truncated/rounded", () => {
    const result = interpretTranscript(
      "Sharma Garments ke 10 pieces silai kiye, 22.567 rupaye per piece.",
      baseContext(),
    );
    expect(result.proposedFields.ratePaise).toBeUndefined();
    expect(result.missingFields).toContain("ratePaise");
  });
});

describe("B5: fractional piece quantities are rejected, not truncated", () => {
  it("'18.5 pieces' is not accepted as quantity 18 or 5", () => {
    const result = interpretTranscript(
      "Sharma Garments ke 18.5 pieces silai kiye, 22 rupaye per piece.",
      baseContext(),
    );
    expect(result.proposedFields.quantity).toBeUndefined();
    expect(result.missingFields).toContain("quantity");
  });
});

describe("B5: unreasonably large amounts are rejected", () => {
  it("a rate far beyond any plausible wage is not accepted", () => {
    const result = interpretTranscript(
      `Sharma Garments ke 10 pieces silai kiye, ${MAX_REASONABLE_PAISE + 1} rupaye per piece.`,
      baseContext(),
    );
    expect(result.proposedFields.ratePaise).toBeUndefined();
  });

  it("parseRupeesToPaise rejects rather than silently losing precision on huge strings", () => {
    expect(parseRupeesToPaise("999999999999999")).toBeNull();
  });
});

describe("B5: the state machine re-validates even if the interpreter is bypassed", () => {
  it("rejects a zero rate at pending-action creation time, asking again instead of accepting it", () => {
    const next = reduceTranscript(
      INITIAL_SNAPSHOT,
      {
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: { payerName: "Sharma Garments", quantity: 10, ratePaise: 0 },
        missingFields: [],
        rawText: "synthetic",
        matchedPattern: "test",
      },
      EMPTY_CONTEXT,
    );
    expect(next.pendingAction?.proposedFields.ratePaise).toBeUndefined();
    expect(next.pendingAction?.missingFields).toContain("ratePaise");
    expect(next.state).toBe("CLARIFYING");
  });

  it("rejects a negative quantity at pending-action creation time", () => {
    const next = reduceTranscript(
      INITIAL_SNAPSHOT,
      {
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: { payerName: "Sharma Garments", quantity: -5, ratePaise: 2200 },
        missingFields: [],
        rawText: "synthetic",
        matchedPattern: "test",
      },
      EMPTY_CONTEXT,
    );
    expect(next.pendingAction?.proposedFields.quantity).toBeUndefined();
    expect(next.pendingAction?.missingFields).toContain("quantity");
  });

  it("rejects an amount over the sanity ceiling even if it reached the reducer directly", () => {
    const next = reduceTranscript(
      INITIAL_SNAPSHOT,
      {
        actionType: "RECORD_PAYMENT",
        proposedFields: { payerName: "Sharma Garments", paymentAmountPaise: MAX_REASONABLE_PAISE * 10 },
        missingFields: [],
        rawText: "synthetic",
        matchedPattern: "test",
      },
      EMPTY_CONTEXT,
    );
    expect(next.pendingAction?.proposedFields.paymentAmountPaise).toBeUndefined();
    expect(next.pendingAction?.missingFields).toContain("paymentAmountPaise");
  });
});

describe("B5: persistence is the last line of defense", () => {
  it("commitPendingAction throws rather than writing an invalid rate, even if somehow asked to", () => {
    const db = createTestDB(`mehnatnama-boundary-${Date.now()}`);
    const invalidAction: PendingAction = {
      operationId: "op-invalid",
      actionType: "CREATE_WORK_ENTRY",
      proposedFields: { payerName: "Sharma Garments", quantity: 10, ratePaise: -100 },
      missingFields: [],
      state: "AWAITING_CONFIRMATION",
      createdAt: "2026-11-30T10:00:00.000Z",
    };
    return expect(commitPendingAction(db, invalidAction, [])).rejects.toThrow();
  });
});
