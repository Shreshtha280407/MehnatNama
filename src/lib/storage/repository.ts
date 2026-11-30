import type { MehnatNamaDB } from "./db";
import type {
  CorrectionEvent,
  DisputeFlag,
  MoneyTransaction,
  Payer,
  PendingAction,
  WorkEntry,
} from "@/types";
import { computeGrossEarnedPaise, formatPaiseAsRupees } from "@/lib/money/money";
import { computePayerBalance, type PayerBalance } from "@/lib/money/ledger";
import { isValidMoneyAmount, isValidQuantity, isValidRate } from "@/lib/validation/financialGuards";

export async function listPayers(db: MehnatNamaDB): Promise<Payer[]> {
  return db.payers.toArray();
}

export async function listWorkEntries(db: MehnatNamaDB): Promise<WorkEntry[]> {
  return db.workEntries.toArray();
}

export async function listTransactions(db: MehnatNamaDB): Promise<MoneyTransaction[]> {
  return db.transactions.toArray();
}

export async function listDisputeFlags(db: MehnatNamaDB): Promise<DisputeFlag[]> {
  return db.disputeFlags.toArray();
}

export async function listCorrections(db: MehnatNamaDB): Promise<CorrectionEvent[]> {
  return db.corrections.toArray();
}

/**
 * Flags a saved record (a work entry or a payment/advance transaction) as
 * disputed. This only ever adds a DisputeFlag row — it never modifies the
 * original WorkEntry/MoneyTransaction, so the worker's original saved
 * numbers are always preserved exactly as confirmed, dispute or not.
 */
export async function createDisputeFlag(
  db: MehnatNamaDB,
  relatedRecordId: string,
  reason: string,
): Promise<DisputeFlag> {
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    throw new Error("A dispute reason is required");
  }
  const flag: DisputeFlag = {
    id: crypto.randomUUID(),
    relatedRecordId,
    reason: trimmedReason,
    status: "OPEN",
    createdAt: new Date().toISOString(),
  };
  await db.disputeFlags.add(flag);
  return flag;
}

export async function resolveDisputeFlag(db: MehnatNamaDB, disputeId: string): Promise<void> {
  await db.disputeFlags.update(disputeId, { status: "RESOLVED" });
}

export async function findPayerByName(db: MehnatNamaDB, name: string): Promise<Payer | null> {
  const normalized = name.trim().toLowerCase();
  const all = await db.payers.toArray();
  return all.find((p) => p.displayName.trim().toLowerCase() === normalized) ?? null;
}

export async function getPayerBalanceByName(
  db: MehnatNamaDB,
  name: string,
): Promise<PayerBalance | null> {
  const payer = await findPayerByName(db, name);
  if (!payer) return null;
  const [entries, transactions] = await Promise.all([
    db.workEntries.where("payerId").equals(payer.id).toArray(),
    db.transactions.where("payerId").equals(payer.id).toArray(),
  ]);
  return computePayerBalance(payer, entries, transactions);
}

export interface CommitResult {
  summary: string;
  workEntryId?: string;
  transactionId?: string;
  alreadyCommitted: boolean;
}

/**
 * Persists a confirmed PendingAction as a single atomic Dexie transaction.
 * Idempotent: if this operationId has already been committed (e.g. a
 * duplicate "confirm" event fired twice), the previously recorded result is
 * returned and no new rows are written.
 */
export async function commitPendingAction(
  db: MehnatNamaDB,
  pendingAction: PendingAction,
  corrections: CorrectionEvent[],
): Promise<CommitResult> {
  return db.transaction(
    "rw",
    [db.payers, db.workEntries, db.transactions, db.corrections, db.committedOperations],
    async () => {
      const existing = await db.committedOperations.get(pendingAction.operationId);
      if (existing) {
        return {
          summary: existing.resultSummary,
          workEntryId: existing.workEntryId,
          alreadyCommitted: true,
        };
      }

      const fields = pendingAction.proposedFields;
      const now = new Date().toISOString();

      let payer: Payer | null = fields.payerId
        ? (await db.payers.get(fields.payerId)) ?? null
        : null;
      if (!payer && fields.payerName) {
        payer = await findPayerByName(db, fields.payerName);
      }
      if (!payer) {
        if (!fields.payerName) {
          throw new Error("Cannot commit an action without a resolved payer");
        }
        payer = {
          id: crypto.randomUUID(),
          displayName: fields.payerName,
          createdAt: now,
        };
        await db.payers.add(payer);
      }

      let workEntryId: string | undefined;
      let transactionId: string | undefined;
      const transactionIds: string[] = [];
      let summary = "";

      if (pendingAction.actionType === "CREATE_WORK_ENTRY") {
        const quantity = fields.quantity!;
        const ratePaise = fields.ratePaise!;
        // Final trust-boundary check, independent of whatever the interpreter
        // and conversation state machine already validated — an invalid value
        // must never reach IndexedDB, no matter how it got this far.
        if (!isValidQuantity(quantity) || !isValidRate(ratePaise)) {
          throw new Error("Cannot persist a work entry with an invalid quantity or rate");
        }
        if (fields.paymentAmountPaise !== undefined && !isValidMoneyAmount(fields.paymentAmountPaise)) {
          throw new Error("Cannot persist a work entry with an invalid payment amount");
        }
        if (fields.advanceAmountPaise !== undefined && !isValidMoneyAmount(fields.advanceAmountPaise)) {
          throw new Error("Cannot persist a work entry with an invalid advance amount");
        }
        const grossEarnedPaise = computeGrossEarnedPaise(quantity, ratePaise);
        const workEntry: WorkEntry = {
          id: crypto.randomUUID(),
          payerId: payer.id,
          workDate: fields.workDate ?? now.slice(0, 10),
          workType: fields.workType ?? "Piece work",
          quantity,
          unit: fields.unit ?? "pieces",
          ratePaise,
          grossEarnedPaise,
          status: "CONFIRMED",
          createdAt: now,
          updatedAt: now,
        };
        await db.workEntries.add(workEntry);
        workEntryId = workEntry.id;

        if (fields.paymentAmountPaise !== undefined) {
          const transaction: MoneyTransaction = {
            id: crypto.randomUUID(),
            payerId: payer.id,
            type: "PAYMENT",
            amountPaise: fields.paymentAmountPaise,
            transactionDate: workEntry.workDate,
            createdAt: now,
          };
          await db.transactions.add(transaction);
          transactionId = transaction.id;
          transactionIds.push(transaction.id);
        }
        if (fields.advanceAmountPaise !== undefined) {
          const transaction: MoneyTransaction = {
            id: crypto.randomUUID(),
            payerId: payer.id,
            type: "ADVANCE",
            amountPaise: fields.advanceAmountPaise,
            transactionDate: workEntry.workDate,
            createdAt: now,
          };
          await db.transactions.add(transaction);
          transactionIds.push(transaction.id);
        }

        summary = `${quantity} ${workEntry.unit} ${workEntry.workType} — ${formatPaiseAsRupees(grossEarnedPaise)} save ho gaya.`;
      } else if (pendingAction.actionType === "RECORD_PAYMENT" || pendingAction.actionType === "RECORD_ADVANCE") {
        const isAdvance = pendingAction.actionType === "RECORD_ADVANCE";
        const amountPaise = isAdvance ? fields.advanceAmountPaise! : fields.paymentAmountPaise!;
        if (!isValidMoneyAmount(amountPaise)) {
          throw new Error(`Cannot persist an invalid ${isAdvance ? "advance" : "payment"} amount`);
        }
        const transaction: MoneyTransaction = {
          id: crypto.randomUUID(),
          payerId: payer.id,
          type: isAdvance ? "ADVANCE" : "PAYMENT",
          amountPaise,
          transactionDate: fields.workDate ?? now.slice(0, 10),
          createdAt: now,
        };
        await db.transactions.add(transaction);
        transactionId = transaction.id;
        transactionIds.push(transaction.id);
        summary = `${formatPaiseAsRupees(amountPaise)} ${isAdvance ? "advance" : "payment"} save ho gaya.`;
      } else {
        throw new Error(`Cannot commit action type ${pendingAction.actionType}`);
      }

      for (const correction of corrections) {
        await db.corrections.add({
          ...correction,
          relatedRecordId: workEntryId ?? correction.relatedRecordId,
        });
      }

      await db.committedOperations.add({
        operationId: pendingAction.operationId,
        resultSummary: summary,
        workEntryId,
        transactionIds,
        createdAt: now,
      });

      return { summary, workEntryId, transactionId, alreadyCommitted: false };
    },
  );
}

/** Explicit, user-initiated wipe of all locally stored records. Never called automatically. */
export async function resetAllData(db: MehnatNamaDB): Promise<void> {
  await db.transaction(
    "rw",
    [db.payers, db.workEntries, db.transactions, db.corrections, db.disputeFlags, db.committedOperations],
    async () => {
      await Promise.all([
        db.payers.clear(),
        db.workEntries.clear(),
        db.transactions.clear(),
        db.corrections.clear(),
        db.disputeFlags.clear(),
        db.committedOperations.clear(),
      ]);
    },
  );
}
