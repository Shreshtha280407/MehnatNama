"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DEFAULT_DB_NAME, getDB } from "@/lib/storage/db";
import {
  commitPendingAction,
  createDisputeFlag,
  listCorrections,
  listDisputeFlags,
  listPayers,
  listTransactions,
  listWorkEntries,
  resetAllData,
  resolveDisputeFlag,
} from "@/lib/storage/repository";
import { computePayerBalance, buildStatement } from "@/lib/money/ledger";
import { interpretTranscript } from "@/lib/interpretation/interpreter";
import {
  reduceSaveFailed,
  reduceSaveSucceeded,
  reduceTranscript,
} from "@/lib/conversation/stateMachine";
import { INITIAL_SNAPSHOT, type ConversationContext, type ConversationSnapshot } from "@/lib/conversation/types";
import { toIsoDate } from "@/lib/dates/dates";
import type { CorrectionEvent, DisputeFlag, MoneyTransaction, Payer, WorkEntry } from "@/types";
import { speak } from "@/lib/speech/synthesis";

export interface UseConversationEngineOptions {
  speakResponses: boolean;
  /**
   * Which IndexedDB database this engine instance reads from and writes to.
   * Defaults to the real worker ledger. The Guided Demo passes a separate
   * name so demo transcripts can never be written into — or wipe — real
   * records.
   */
  dbName?: string;
}

export function useConversationEngine({
  speakResponses,
  dbName = DEFAULT_DB_NAME,
}: UseConversationEngineOptions) {
  const [snapshot, setSnapshot] = useState<ConversationSnapshot>(INITIAL_SNAPSHOT);
  const [payers, setPayers] = useState<Payer[]>([]);
  const [workEntries, setWorkEntries] = useState<WorkEntry[]>([]);
  const [transactions, setTransactions] = useState<MoneyTransaction[]>([]);
  const [disputeFlags, setDisputeFlags] = useState<DisputeFlag[]>([]);
  const [corrections, setCorrections] = useState<CorrectionEvent[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const refreshData = useCallback(async () => {
    const db = getDB(dbName);
    const [p, w, t, d, c] = await Promise.all([
      listPayers(db),
      listWorkEntries(db),
      listTransactions(db),
      listDisputeFlags(db),
      listCorrections(db),
    ]);
    setPayers(p);
    setWorkEntries(w);
    setTransactions(t);
    setDisputeFlags(d);
    setCorrections(c);
    setIsLoaded(true);
  }, [dbName]);

  useEffect(() => {
    // Initial load from IndexedDB (an external system) on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshData();
  }, [refreshData]);

  const resolvePayerByNameOrId = useCallback(
    (payerName?: string, payerId?: string): Payer | null => {
      if (payerId) return payers.find((p) => p.id === payerId) ?? null;
      if (!payerName) return null;
      const normalized = payerName.trim().toLowerCase();
      return payers.find((p) => p.displayName.trim().toLowerCase() === normalized) ?? null;
    },
    [payers],
  );

  const processTranscript = useCallback(
    (text: string) => {
      const interpretation = interpretTranscript(text, {
        knownPayers: payers,
        pendingAction: snapshot.pendingAction,
        referenceDate: new Date(),
      });

      const mentionedPayer = resolvePayerByNameOrId(
        interpretation.proposedFields.payerName,
        interpretation.proposedFields.payerId,
      );
      const resolvedPayerBalance = mentionedPayer
        ? computePayerBalance(mentionedPayer, workEntries, transactions)
        : null;

      const todayIso = toIsoDate(new Date());
      const context: ConversationContext = {
        resolvedPayerBalance,
        workHistory: workEntries.filter(
          (entry) => entry.workDate === todayIso && entry.status === "CONFIRMED",
        ),
        statement: buildStatement(payers, workEntries, transactions, new Date().toISOString()),
      };

      const next = reduceTranscript(snapshot, interpretation, context);
      setSnapshot(next);
      if (speakResponses && next.assistantMessage) {
        speak(next.assistantMessage, "hi-IN");
      }
    },
    [payers, workEntries, transactions, snapshot, resolvePayerByNameOrId, speakResponses],
  );

  useEffect(() => {
    if (snapshot.state !== "SAVING" || !snapshot.pendingAction) return;
    let cancelled = false;

    (async () => {
      try {
        const db = getDB(dbName);
        const result = await commitPendingAction(db, snapshot.pendingAction!, snapshot.pendingCorrections);
        if (cancelled) return;
        await refreshData();
        setSnapshot((current) =>
          current.state === "SAVING" ? reduceSaveSucceeded(current, result.summary) : current,
        );
        if (speakResponses) speak(result.summary, "hi-IN");
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Unknown error";
        setSnapshot((current) => (current.state === "SAVING" ? reduceSaveFailed(current, message) : current));
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot.state]);

  const acknowledge = useCallback(() => {
    setSnapshot(INITIAL_SNAPSHOT);
  }, []);

  // Wipes whichever database THIS engine instance is bound to — the real
  // ledger for the main dashboard engine, or only the demo database for the
  // Guided Demo's own engine instance. Never call the main dashboard's
  // version of this casually: it deletes real worker records.
  const wipeAllData = useCallback(async () => {
    await resetAllData(getDB(dbName));
    await refreshData();
    setSnapshot(INITIAL_SNAPSHOT);
  }, [dbName, refreshData]);

  const balances = useMemo(
    () => payers.map((payer) => computePayerBalance(payer, workEntries, transactions)),
    [payers, workEntries, transactions],
  );

  // Flags a saved record as disputed. This never changes the record's
  // confirmed amount — it only adds a DisputeFlag row alongside it.
  const disputeRecord = useCallback(
    async (relatedRecordId: string, reason: string) => {
      await createDisputeFlag(getDB(dbName), relatedRecordId, reason);
      await refreshData();
    },
    [dbName, refreshData],
  );

  const resolveDispute = useCallback(
    async (disputeId: string) => {
      await resolveDisputeFlag(getDB(dbName), disputeId);
      await refreshData();
    },
    [dbName, refreshData],
  );

  return {
    snapshot,
    payers,
    workEntries,
    transactions,
    disputeFlags,
    corrections,
    balances,
    isLoaded,
    processTranscript,
    acknowledge,
    wipeAllData,
    disputeRecord,
    resolveDispute,
  };
}
