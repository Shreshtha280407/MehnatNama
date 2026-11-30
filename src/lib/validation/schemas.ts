import { z } from "zod";

export const LanguageSchema = z.enum(["hi", "hi-Latn", "en"]);
export type Language = z.infer<typeof LanguageSchema>;

export const WorkerProfileSchema = z.object({
  id: z.string(),
  displayName: z.string().min(1),
  preferredLanguage: LanguageSchema,
  createdAt: z.string(),
});
export type WorkerProfile = z.infer<typeof WorkerProfileSchema>;

export const PayerSchema = z.object({
  id: z.string(),
  displayName: z.string().min(1),
  optionalContact: z.string().optional(),
  createdAt: z.string(),
});
export type Payer = z.infer<typeof PayerSchema>;

export const WorkEntryStatusSchema = z.enum(["PENDING", "CONFIRMED", "CANCELLED"]);
export type WorkEntryStatus = z.infer<typeof WorkEntryStatusSchema>;

export const WorkEntrySchema = z.object({
  id: z.string(),
  payerId: z.string(),
  workDate: z.string(),
  workType: z.string().min(1),
  quantity: z.number().int().nonnegative(),
  unit: z.string().min(1),
  ratePaise: z.number().int().nonnegative(),
  grossEarnedPaise: z.number().int().nonnegative(),
  status: WorkEntryStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type WorkEntry = z.infer<typeof WorkEntrySchema>;

export const MoneyTransactionTypeSchema = z.enum(["PAYMENT", "ADVANCE"]);
export type MoneyTransactionType = z.infer<typeof MoneyTransactionTypeSchema>;

export const MoneyTransactionSchema = z.object({
  id: z.string(),
  payerId: z.string(),
  type: MoneyTransactionTypeSchema,
  amountPaise: z.number().int().nonnegative(),
  transactionDate: z.string(),
  notes: z.string().optional(),
  createdAt: z.string(),
});
export type MoneyTransaction = z.infer<typeof MoneyTransactionSchema>;

export const PendingActionStateSchema = z.enum([
  "AWAITING_CONFIRMATION",
  "CONFIRMED",
  "CANCELLED",
]);
export type PendingActionState = z.infer<typeof PendingActionStateSchema>;

export const ActionTypeSchema = z.enum([
  "CREATE_WORK_ENTRY",
  "RECORD_PAYMENT",
  "RECORD_ADVANCE",
  "CORRECT_PENDING_ACTION",
  "CONFIRM_ACTION",
  "CANCEL_ACTION",
  "QUERY_BALANCE",
  "QUERY_WORK_HISTORY",
  "GENERATE_STATEMENT",
  "UNKNOWN",
]);
export type ActionType = z.infer<typeof ActionTypeSchema>;

export const ProposedFieldsSchema = z.object({
  payerName: z.string().optional(),
  payerId: z.string().optional(),
  workType: z.string().optional(),
  quantity: z.number().int().nonnegative().optional(),
  unit: z.string().optional(),
  ratePaise: z.number().int().nonnegative().optional(),
  paymentAmountPaise: z.number().int().nonnegative().optional(),
  advanceAmountPaise: z.number().int().nonnegative().optional(),
  workDate: z.string().optional(),
});
export type ProposedFields = z.infer<typeof ProposedFieldsSchema>;

export const PendingActionSchema = z.object({
  operationId: z.string(),
  actionType: ActionTypeSchema,
  proposedFields: ProposedFieldsSchema,
  missingFields: z.array(z.string()),
  state: PendingActionStateSchema,
  createdAt: z.string(),
});
export type PendingAction = z.infer<typeof PendingActionSchema>;

export const CorrectionEventSchema = z.object({
  id: z.string(),
  relatedRecordId: z.string(),
  field: z.string(),
  before: z.string(),
  after: z.string(),
  timestamp: z.string(),
});
export type CorrectionEvent = z.infer<typeof CorrectionEventSchema>;

export const DisputeFlagStatusSchema = z.enum(["OPEN", "RESOLVED"]);
export type DisputeFlagStatus = z.infer<typeof DisputeFlagStatusSchema>;

export const DisputeFlagSchema = z.object({
  id: z.string(),
  relatedRecordId: z.string(),
  reason: z.string().min(1),
  status: DisputeFlagStatusSchema,
  createdAt: z.string(),
});
export type DisputeFlag = z.infer<typeof DisputeFlagSchema>;
