import type { ActionType, Payer, PendingAction, ProposedFields } from "@/types";

export interface InterpretationContext {
  knownPayers: Payer[];
  pendingAction: PendingAction | null;
  referenceDate: Date;
}

export interface InterpretationResult {
  actionType: ActionType;
  proposedFields: ProposedFields;
  missingFields: string[];
  rawText: string;
  /** Human-readable note on what was understood; never used for financial math. */
  matchedPattern: string;
}

/**
 * A speech or text transcription provider. The built-in implementation is the
 * browser Web Speech API; a server-side Groq Whisper provider can implement
 * the same interface later without touching callers.
 */
export interface TranscriptionProvider {
  readonly id: string;
  readonly requiresApiKey: boolean;
}

/**
 * An intent-interpretation provider. The built-in implementation is a fixed,
 * deterministic pattern matcher — NOT a general-purpose LLM. A Groq-backed
 * LLM provider can implement this same interface later; it still must never
 * perform the final monetary arithmetic itself.
 */
export interface InterpretationProvider {
  readonly id: string;
  readonly requiresApiKey: boolean;
  interpret(text: string, context: InterpretationContext): InterpretationResult;
}
