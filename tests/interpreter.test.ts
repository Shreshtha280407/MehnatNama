import { describe, expect, it } from "vitest";
import { interpretTranscript } from "@/lib/interpretation/interpreter";
import type { InterpretationContext } from "@/lib/interpretation/types";
import type { Payer, PendingAction } from "@/types";

const REFERENCE_DATE = new Date("2026-11-30T10:00:00");

function baseContext(overrides: Partial<InterpretationContext> = {}): InterpretationContext {
  return {
    knownPayers: [],
    pendingAction: null,
    referenceDate: REFERENCE_DATE,
    ...overrides,
  };
}

describe("interpreter: CREATE_WORK_ENTRY", () => {
  it("extracts payer, quantity, rate and payment from the full combined utterance", () => {
    const result = interpretTranscript(
      "Aaj Sharma Garments ke 18 pieces silai kiye, 22 rupaye per piece, 150 rupaye mil gaye.",
      baseContext(),
    );
    expect(result.actionType).toBe("CREATE_WORK_ENTRY");
    expect(result.proposedFields.payerName).toBe("Sharma Garments");
    expect(result.proposedFields.quantity).toBe(18);
    expect(result.proposedFields.ratePaise).toBe(2200);
    expect(result.proposedFields.paymentAmountPaise).toBe(15000);
    expect(result.proposedFields.workType).toBe("Stitching");
    expect(result.missingFields).toEqual([]);
  });

  it("supports the 'ek piece ke' rate phrasing with no payer mentioned", () => {
    const result = interpretTranscript("18 piece banaye, 22 rupaye ek piece ke.", baseContext());
    expect(result.actionType).toBe("CREATE_WORK_ENTRY");
    expect(result.proposedFields.quantity).toBe(18);
    expect(result.proposedFields.ratePaise).toBe(2200);
    expect(result.proposedFields.payerName).toBeUndefined();
    expect(result.missingFields).toContain("payerName");
  });

  it("flags a missing rate instead of guessing one", () => {
    const result = interpretTranscript("Sharma ji ke 18 pieces silai kiye.", baseContext());
    expect(result.actionType).toBe("CREATE_WORK_ENTRY");
    expect(result.proposedFields.ratePaise).toBeUndefined();
    expect(result.missingFields).toContain("ratePaise");
  });

  it("resolves 'Sharma ji' to a clean payer name without the honorific", () => {
    const result = interpretTranscript(
      "Sharma ji ke 18 pieces silai kiye, 22 rupaye per piece.",
      baseContext(),
    );
    expect(result.proposedFields.payerName).toBe("Sharma");
  });

  it("resolves a transcript against an already-known payer", () => {
    const knownPayer: Payer = { id: "p1", displayName: "Sharma Garments", createdAt: "2026-11-01" };
    const result = interpretTranscript(
      "Sharma Garments ke 10 pieces silai kiye, 20 rupaye per piece.",
      baseContext({ knownPayers: [knownPayer] }),
    );
    expect(result.proposedFields.payerId).toBe("p1");
  });
});

describe("interpreter: RECORD_PAYMENT and RECORD_ADVANCE", () => {
  it("classifies a standalone payment utterance", () => {
    const result = interpretTranscript("Sharma Garments se 150 rupaye payment mila.", baseContext());
    expect(result.actionType).toBe("RECORD_PAYMENT");
    expect(result.proposedFields.payerName).toBe("Sharma Garments");
    expect(result.proposedFields.paymentAmountPaise).toBe(15000);
  });

  it("classifies a standalone advance utterance", () => {
    const result = interpretTranscript("Sharma Garments se 100 rupaye advance mila.", baseContext());
    expect(result.actionType).toBe("RECORD_ADVANCE");
    expect(result.proposedFields.advanceAmountPaise).toBe(10000);
  });
});

describe("interpreter: unclear monetary values are never guessed", () => {
  it("does not invent a rate when none is spoken", () => {
    const result = interpretTranscript("Aaj Sharma ji ke kaam kiya.", baseContext());
    expect(result.proposedFields.ratePaise).toBeUndefined();
    expect(result.proposedFields.paymentAmountPaise).toBeUndefined();
  });

  it("falls back to UNKNOWN for unrelated speech", () => {
    const result = interpretTranscript("Mausam aaj accha hai.", baseContext());
    expect(result.actionType).toBe("UNKNOWN");
  });
});

describe("interpreter: corrections require an existing pending action", () => {
  const pendingAction: PendingAction = {
    operationId: "op-1",
    actionType: "CREATE_WORK_ENTRY",
    proposedFields: { payerName: "Sharma Garments", quantity: 18, ratePaise: 2200, paymentAmountPaise: 15000 },
    missingFields: [],
    state: "AWAITING_CONFIRMATION",
    createdAt: "2026-11-30T10:00:00.000Z",
  };

  it("parses a quantity correction", () => {
    const result = interpretTranscript("18 nahi, 16 pieces the.", baseContext({ pendingAction }));
    expect(result.actionType).toBe("CORRECT_PENDING_ACTION");
    expect(result.proposedFields).toEqual({ quantity: 16 });
  });

  it("parses a rate correction", () => {
    const result = interpretTranscript("Rate 22 nahi 25 tha.", baseContext({ pendingAction }));
    expect(result.actionType).toBe("CORRECT_PENDING_ACTION");
    expect(result.proposedFields).toEqual({ ratePaise: 2500 });
  });

  it("does not treat correction-shaped text as a correction without a pending action", () => {
    const result = interpretTranscript("18 nahi, 16 pieces the.", baseContext({ pendingAction: null }));
    expect(result.actionType).not.toBe("CORRECT_PENDING_ACTION");
  });
});

describe("interpreter: confirm and cancel", () => {
  const pendingAction: PendingAction = {
    operationId: "op-1",
    actionType: "CREATE_WORK_ENTRY",
    proposedFields: { payerName: "Sharma Garments", quantity: 16, ratePaise: 2200 },
    missingFields: [],
    state: "AWAITING_CONFIRMATION",
    createdAt: "2026-11-30T10:00:00.000Z",
  };

  it("recognizes 'Haan, save karo.' as a confirmation", () => {
    const result = interpretTranscript("Haan, save karo.", baseContext({ pendingAction }));
    expect(result.actionType).toBe("CONFIRM_ACTION");
  });

  it("recognizes 'Nahi, cancel karo.' as a cancellation", () => {
    const result = interpretTranscript("Nahi, cancel karo.", baseContext({ pendingAction }));
    expect(result.actionType).toBe("CANCEL_ACTION");
  });
});

describe("interpreter: queries", () => {
  it("recognizes a balance query with payer", () => {
    const knownPayer: Payer = { id: "p1", displayName: "Sharma Garments", createdAt: "2026-11-01" };
    const result = interpretTranscript(
      "Sharma Garments se kitna baaki hai?",
      baseContext({ knownPayers: [knownPayer] }),
    );
    expect(result.actionType).toBe("QUERY_BALANCE");
    expect(result.proposedFields.payerId).toBe("p1");
  });

  it("recognizes a statement request", () => {
    const result = interpretTranscript("Mera hisaab banao.", baseContext());
    expect(result.actionType).toBe("GENERATE_STATEMENT");
  });

  it("recognizes a work-history request distinct from a statement request", () => {
    const result = interpretTranscript("Aaj ka hisaab dikhao.", baseContext());
    expect(result.actionType).toBe("QUERY_WORK_HISTORY");
  });
});
