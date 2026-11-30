import type { CorrectionEvent, PendingAction, WorkEntry } from "@/types";
import type { PayerBalance, Statement } from "@/lib/money/ledger";

export type ConversationState =
  | "IDLE"
  | "LISTENING"
  | "TRANSCRIBING"
  | "INTERPRETING"
  | "CLARIFYING"
  | "AWAITING_CONFIRMATION"
  | "SAVING"
  | "SUCCESS"
  | "ERROR";

export interface ConversationContext {
  /** Balance for the payer referenced in the current utterance, if one could be resolved. */
  resolvedPayerBalance: PayerBalance | null;
  workHistory: WorkEntry[];
  statement: Statement | null;
}

export interface ConversationSnapshot {
  state: ConversationState;
  pendingAction: PendingAction | null;
  /** Corrections applied to the current pending action, not yet persisted. */
  pendingCorrections: CorrectionEvent[];
  assistantMessage: string;
  lastSavedEntrySummary: string | null;
  queryAnswer: string | null;
  error: string | null;
}

export const INITIAL_SNAPSHOT: ConversationSnapshot = {
  state: "IDLE",
  pendingAction: null,
  pendingCorrections: [],
  assistantMessage: "",
  lastSavedEntrySummary: null,
  queryAnswer: null,
  error: null,
};
