"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getDB } from "@/lib/storage/db";
import {
  commitPendingAction,
  listPayers,
  listTransactions,
  listWorkEntries,
  resetAllData,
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
import type { MoneyTransaction, Payer, WorkEntry } from "@/types";
import { speak } from "@/lib/speech/synthesis";

export interface UseConversationEngineOptions {
  speakResponses: boolean;
}

export function useConversationEngine({ speakResponses }: UseConversationEngineOptions) {
  const [snapshot, setSnapshot] = useState<ConversationSnapshot>(INITIAL_SNAPSHOT);
  const [payers, setPayers] = useState<Payer[]>([]);
  const [workEntries, setWorkEntries] = useState<WorkEntry[]>([]);
  const [transactions, setTransactions] = useState<MoneyTransaction[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const refreshData = useCallback(async () => {
    const db = getDB();
    const [p, w, t] = await Promise.all([listPayers(db), listWorkEntries(db), listTransactions(db)]);
    setPayers(p);
    setWorkEntries(w);
    setTransactions(t);
    setIsLoaded(true);
  }, []);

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
        const db = getDB();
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

  const resetDemoData = useCallback(async () => {
    await resetAllData(getDB());
    await refreshData();
    setSnapshot(INITIAL_SNAPSHOT);
  }, [refreshData]);

  const balances = useMemo(
    () => payers.map((payer) => computePayerBalance(payer, workEntries, transactions)),
    [payers, workEntries, transactions],
  );

  return {
    snapshot,
    payers,
    workEntries,
    transactions,
    balances,
    isLoaded,
    processTranscript,
    acknowledge,
    resetDemoData,
  };
}
