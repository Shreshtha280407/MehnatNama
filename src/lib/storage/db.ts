import Dexie, { type EntityTable } from "dexie";
import type {
  CorrectionEvent,
  DisputeFlag,
  MoneyTransaction,
  Payer,
  WorkEntry,
  WorkerProfile,
} from "@/types";

export interface CommittedOperation {
  operationId: string;
  resultSummary: string;
  workEntryId?: string;
  transactionIds: string[];
  createdAt: string;
}

export class MehnatNamaDB extends Dexie {
  payers!: EntityTable<Payer, "id">;
  workEntries!: EntityTable<WorkEntry, "id">;
  transactions!: EntityTable<MoneyTransaction, "id">;
  corrections!: EntityTable<CorrectionEvent, "id">;
  disputeFlags!: EntityTable<DisputeFlag, "id">;
  workerProfiles!: EntityTable<WorkerProfile, "id">;
  committedOperations!: EntityTable<CommittedOperation, "operationId">;

  constructor(name = "mehnatnama") {
    super(name);
    this.version(1).stores({
      payers: "id, displayName",
      workEntries: "id, payerId, workDate, status",
      transactions: "id, payerId, type, transactionDate",
      corrections: "id, relatedRecordId",
      disputeFlags: "id, relatedRecordId, status",
      workerProfiles: "id",
      committedOperations: "operationId",
    });
  }
}

let dbInstance: MehnatNamaDB | null = null;

/** Lazily creates the single shared Dexie instance (IndexedDB only exists in the browser). */
export function getDB(): MehnatNamaDB {
  if (!dbInstance) {
    dbInstance = new MehnatNamaDB();
  }
  return dbInstance;
}

/** Test-only: create an isolated DB instance so tests never share state. */
export function createTestDB(name: string): MehnatNamaDB {
  return new MehnatNamaDB(name);
}
