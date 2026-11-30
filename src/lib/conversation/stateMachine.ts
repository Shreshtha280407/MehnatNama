import type { ActionType, CorrectionEvent, PendingAction, ProposedFields } from "@/types";
import { computeGrossEarnedPaise, computeOutstandingPaise, formatPaiseAsRupees } from "@/lib/money/money";
import { isValidMoneyAmount, isValidQuantity, isValidRate } from "@/lib/validation/financialGuards";
import type { ConversationContext, ConversationSnapshot } from "./types";
import type { InterpretationResult } from "@/lib/interpretation/types";

function requiredFieldsFor(actionType: ActionType): (keyof ProposedFields)[] {
  switch (actionType) {
    case "CREATE_WORK_ENTRY":
      return ["payerName", "quantity", "ratePaise"];
    case "RECORD_PAYMENT":
      return ["payerName", "paymentAmountPaise"];
    case "RECORD_ADVANCE":
      return ["payerName", "advanceAmountPaise"];
    default:
      return [];
  }
}

/**
 * Trust boundary: every numeric field is re-validated here, independent of
 * whatever the interpreter already checked, before it's allowed onto a
 * PendingAction. A present-but-invalid value (zero/negative rate, zero
 * quantity, an amount over the sanity ceiling) is treated exactly like a
 * missing one — the worker is asked again — rather than ever being accepted.
 */
function sanitizeFields(fields: ProposedFields): ProposedFields {
  const sanitized = { ...fields };
  if (sanitized.quantity !== undefined && !isValidQuantity(sanitized.quantity)) {
    delete sanitized.quantity;
  }
  if (sanitized.ratePaise !== undefined && !isValidRate(sanitized.ratePaise)) {
    delete sanitized.ratePaise;
  }
  if (sanitized.paymentAmountPaise !== undefined && !isValidMoneyAmount(sanitized.paymentAmountPaise)) {
    delete sanitized.paymentAmountPaise;
  }
  if (sanitized.advanceAmountPaise !== undefined && !isValidMoneyAmount(sanitized.advanceAmountPaise)) {
    delete sanitized.advanceAmountPaise;
  }
  return sanitized;
}

function recomputeMissingFields(actionType: ActionType, fields: ProposedFields): string[] {
  return requiredFieldsFor(actionType).filter((field) => fields[field] === undefined);
}

function describeMissingFields(missing: string[]): string {
  const labels: Record<string, string> = {
    payerName: "payer ka naam (kiske liye kaam kiya)",
    quantity: "pieces ki sankhya",
    ratePaise: "rate (per piece)",
    paymentAmountPaise: "payment ki rashi",
    advanceAmountPaise: "advance ki rashi",
  };
  return missing.map((field) => labels[field] ?? field).join(", ");
}

function computeProposal(fields: ProposedFields, context: ConversationContext) {
  const hasEarning = fields.quantity !== undefined && fields.ratePaise !== undefined;
  const newEarnedPaise = hasEarning
    ? computeGrossEarnedPaise(fields.quantity!, fields.ratePaise!)
    : 0;
  const newReceivedPaise = (fields.paymentAmountPaise ?? 0) + (fields.advanceAmountPaise ?? 0);

  const existingEarned = context.resolvedPayerBalance?.totalEarnedPaise ?? 0;
  const existingReceived = context.resolvedPayerBalance?.totalReceivedPaise ?? 0;

  const totalEarned = existingEarned + newEarnedPaise;
  const totalReceived = existingReceived + newReceivedPaise;

  return {
    newEarnedPaise,
    newReceivedPaise,
    outstandingPaise: computeOutstandingPaise(totalEarned, totalReceived),
  };
}

function buildProposalMessage(fields: ProposedFields, context: ConversationContext): string {
  const { newEarnedPaise, outstandingPaise } = computeProposal(fields, context);
  const parts: string[] = [];

  if (fields.quantity !== undefined && fields.ratePaise !== undefined) {
    parts.push(
      `Aapne ${fields.quantity} pieces kaam kiya, ${formatPaiseAsRupees(fields.ratePaise)} prati piece. Kul ${formatPaiseAsRupees(newEarnedPaise)} rupaye bane.`,
    );
  }
  if (fields.paymentAmountPaise !== undefined) {
    parts.push(`${formatPaiseAsRupees(fields.paymentAmountPaise)} rupaye mile.`);
  }
  if (fields.advanceAmountPaise !== undefined) {
    parts.push(`${formatPaiseAsRupees(fields.advanceAmountPaise)} rupaye advance mila.`);
  }
  parts.push(`${formatPaiseAsRupees(outstandingPaise)} rupaye baaki hain.`);
  parts.push("Kya main save kar doon?");

  return parts.join(" ");
}

function startNewPendingAction(
  interpretation: InterpretationResult,
  context: ConversationContext,
): ConversationSnapshot {
  const sanitizedFields = sanitizeFields(interpretation.proposedFields);
  const missingFields = recomputeMissingFields(interpretation.actionType, sanitizedFields);
  const pendingAction: PendingAction = {
    operationId: crypto.randomUUID(),
    actionType: interpretation.actionType,
    proposedFields: sanitizedFields,
    missingFields,
    state: "AWAITING_CONFIRMATION",
    createdAt: new Date().toISOString(),
  };

  if (missingFields.length > 0) {
    return {
      state: "CLARIFYING",
      pendingAction,
      pendingCorrections: [],
      assistantMessage: `Mujhe ${describeMissingFields(missingFields)} nahi samajh aaya. Kripya bataiye.`,
      lastSavedEntrySummary: null,
      queryAnswer: null,
      error: null,
    };
  }

  return {
    state: "AWAITING_CONFIRMATION",
    pendingAction,
    pendingCorrections: [],
    assistantMessage: buildProposalMessage(pendingAction.proposedFields, context),
    lastSavedEntrySummary: null,
    queryAnswer: null,
    error: null,
  };
}

function applyCorrection(
  snapshot: ConversationSnapshot,
  interpretation: InterpretationResult,
  context: ConversationContext,
): ConversationSnapshot {
  if (!snapshot.pendingAction) {
    return {
      ...snapshot,
      assistantMessage: "Abhi koi pending entry nahi hai jise correct kiya ja sake.",
    };
  }

  // Normally a correction/clarification-answer touches exactly one field
  // ("18 nahi, 16 pieces the." -> quantity), but a single short answer can
  // legitimately resolve more than one missing field at once (e.g. "Sharma
  // Garments, 22 rupaye" answering both payer and rate together) — merge
  // every field the interpreter extracted, each with its own correction
  // record, while leaving every OTHER field on the pending action untouched.
  const changedFields = Object.keys(interpretation.proposedFields) as (keyof ProposedFields)[];
  if (changedFields.length === 0) return snapshot;

  const mergedFields: ProposedFields = { ...snapshot.pendingAction.proposedFields };
  const newCorrectionEvents: CorrectionEvent[] = [];

  for (const field of changedFields) {
    const before = snapshot.pendingAction.proposedFields[field];
    const after = interpretation.proposedFields[field];
    mergedFields[field] = after as never;
    newCorrectionEvents.push({
      id: crypto.randomUUID(),
      relatedRecordId: snapshot.pendingAction.operationId,
      field,
      before: before === undefined ? "" : String(before),
      after: String(after),
      timestamp: new Date().toISOString(),
    });
  }

  const sanitizedFields = sanitizeFields(mergedFields);
  const missingFields = recomputeMissingFields(snapshot.pendingAction.actionType, sanitizedFields);

  const pendingAction: PendingAction = {
    ...snapshot.pendingAction,
    proposedFields: sanitizedFields,
    missingFields,
  };

  if (missingFields.length > 0) {
    return {
      state: "CLARIFYING",
      pendingAction,
      pendingCorrections: [...snapshot.pendingCorrections, ...newCorrectionEvents],
      assistantMessage: `Mujhe ${describeMissingFields(missingFields)} nahi samajh aaya. Kripya bataiye.`,
      lastSavedEntrySummary: null,
      queryAnswer: null,
      error: null,
    };
  }

  return {
    state: "AWAITING_CONFIRMATION",
    pendingAction,
    pendingCorrections: [...snapshot.pendingCorrections, ...newCorrectionEvents],
    assistantMessage: buildProposalMessage(sanitizedFields, context),
    lastSavedEntrySummary: null,
    queryAnswer: null,
    error: null,
  };
}

function formatBalanceAnswer(context: ConversationContext, payerName?: string): string {
  if (!context.resolvedPayerBalance) {
    return payerName
      ? `${payerName} ke saath abhi koi saved record nahi hai.`
      : "Mujhe samajh nahi aaya aap kis payer ke baare mein pooch rahe hain.";
  }
  const balance = context.resolvedPayerBalance;
  return `${balance.payerName} se ${formatPaiseAsRupees(balance.outstandingPaise)} baaki hain.`;
}

function formatWorkHistoryAnswer(context: ConversationContext): string {
  if (context.workHistory.length === 0) return "Aaj ke liye koi saved entry nahi hai.";
  const lines = context.workHistory.map(
    (entry) => `${entry.workType}: ${entry.quantity} ${entry.unit} — ${formatPaiseAsRupees(entry.grossEarnedPaise)}`,
  );
  return lines.join("\n");
}

function formatStatementAnswer(context: ConversationContext): string {
  if (!context.statement || context.statement.lineItems.length === 0) {
    return "Abhi tak koi saved record nahi hai jisse statement banaya ja sake.";
  }
  const { statement } = context;
  return `Kul kamaya: ${formatPaiseAsRupees(statement.grandTotalEarnedPaise)}, mila: ${formatPaiseAsRupees(statement.grandTotalReceivedPaise)}, baaki: ${formatPaiseAsRupees(statement.grandTotalOutstandingPaise)}.`;
}

export function reduceTranscript(
  snapshot: ConversationSnapshot,
  interpretation: InterpretationResult,
  context: ConversationContext,
): ConversationSnapshot {
  if (snapshot.state === "SAVING") {
    return snapshot;
  }

  switch (interpretation.actionType) {
    case "CORRECT_PENDING_ACTION":
      return applyCorrection(snapshot, interpretation, context);

    case "CANCEL_ACTION": {
      if (!snapshot.pendingAction) {
        return {
          ...snapshot,
          state: "IDLE",
          assistantMessage: "Koi pending entry nahi thi.",
        };
      }
      return {
        state: "IDLE",
        pendingAction: null,
        pendingCorrections: [],
        assistantMessage: "Theek hai, cancel kar diya. Kuch bhi save nahi hua.",
        lastSavedEntrySummary: null,
        queryAnswer: null,
        error: null,
      };
    }

    case "CONFIRM_ACTION": {
      if (!snapshot.pendingAction) {
        return {
          ...snapshot,
          assistantMessage: "Save karne ke liye abhi koi pending entry nahi hai.",
        };
      }
      if (snapshot.pendingAction.missingFields.length > 0) {
        return {
          ...snapshot,
          state: "CLARIFYING",
          assistantMessage: `Pehle ${describeMissingFields(snapshot.pendingAction.missingFields)} bataiye.`,
        };
      }
      return {
        ...snapshot,
        state: "SAVING",
        assistantMessage: "Save ho raha hai...",
      };
    }

    case "QUERY_BALANCE":
      return {
        ...snapshot,
        state: snapshot.pendingAction ? snapshot.state : "SUCCESS",
        // A read-only query must never be mistaken for a save: clear any
        // stale lastSavedEntrySummary left over from an earlier confirmed
        // entry so the UI can tell "this is an answer" from "this was saved"
        // using the snapshot's structured fields alone.
        lastSavedEntrySummary: null,
        queryAnswer: formatBalanceAnswer(context, interpretation.proposedFields.payerName),
        assistantMessage: formatBalanceAnswer(context, interpretation.proposedFields.payerName),
      };

    case "QUERY_WORK_HISTORY":
      return {
        ...snapshot,
        state: snapshot.pendingAction ? snapshot.state : "SUCCESS",
        lastSavedEntrySummary: null,
        queryAnswer: formatWorkHistoryAnswer(context),
        assistantMessage: formatWorkHistoryAnswer(context),
      };

    case "GENERATE_STATEMENT":
      return {
        ...snapshot,
        state: snapshot.pendingAction ? snapshot.state : "SUCCESS",
        lastSavedEntrySummary: null,
        queryAnswer: formatStatementAnswer(context),
        assistantMessage: formatStatementAnswer(context),
      };

    case "CREATE_WORK_ENTRY":
    case "RECORD_PAYMENT":
    case "RECORD_ADVANCE":
      return startNewPendingAction(interpretation, context);

    case "UNKNOWN":
    default:
      return {
        ...snapshot,
        assistantMessage: "Mujhe yeh samajh nahi aaya. Kripya phir se boliye ya type karke bataiye.",
      };
  }
}

export function reduceSaveSucceeded(
  snapshot: ConversationSnapshot,
  summary: string,
): ConversationSnapshot {
  return {
    state: "SUCCESS",
    pendingAction: null,
    pendingCorrections: [],
    assistantMessage: summary,
    lastSavedEntrySummary: summary,
    queryAnswer: null,
    error: null,
  };
}

export function reduceSaveFailed(
  snapshot: ConversationSnapshot,
  error: string,
): ConversationSnapshot {
  return {
    ...snapshot,
    state: "ERROR",
    assistantMessage: `Save karne mein error aayi: ${error}`,
    error,
  };
}

export { buildProposalMessage, computeProposal, recomputeMissingFields, requiredFieldsFor };
