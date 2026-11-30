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

/** The real, worker-entered ledger. */
export const DEFAULT_DB_NAME = "mehnatnama";
/**
 * A completely separate IndexedDB database for the Guided Demo. Demo
 * transcripts run through the exact same pipeline as real input, but they
 * are written here — never into the real ledger above — so a demo
 * play-through (or clearing demo data) can never touch a worker's actual
 * records.
 */
export const DEMO_DB_NAME = "mehnatnama-demo";

const instances = new Map<string, MehnatNamaDB>();

/** Lazily creates one shared Dexie instance per database name. */
export function getDB(name: string = DEFAULT_DB_NAME): MehnatNamaDB {
  let instance = instances.get(name);
  if (!instance) {
    instance = new MehnatNamaDB(name);
    instances.set(name, instance);
  }
  return instance;
}

/** Test-only: create an isolated DB instance so tests never share state. */
export function createTestDB(name: string): MehnatNamaDB {
  return new MehnatNamaDB(name);
}
