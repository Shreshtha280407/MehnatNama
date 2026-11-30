"use client";

import { useState } from "react";
import { RecordingPanel } from "./RecordingPanel";
import { EntryReview } from "./EntryReview";
import { QueryResult } from "./QueryResult";
import { SavedResult } from "./SavedResult";
import { computePayerBalance } from "@/lib/money/ledger";
import type { useConversationEngine } from "@/hooks/useConversationEngine";

interface CaptureFlowProps {
  engine: ReturnType<typeof useConversationEngine>;
}

/**
 * Orchestrates the capture → review → save/result sequence for a single
 * engine instance (the real app engine, or the Guided Demo's sandboxed one).
 * Which view renders is driven entirely by the engine's structured
 * ConversationSnapshot — never by a separate piece of local UI state that
 * could drift out of sync with it.
 */
export function CaptureFlow({ engine }: CaptureFlowProps) {
  const { snapshot, payers, workEntries, transactions, processTranscript, acknowledge } = engine;
  const [lastTranscript, setLastTranscript] = useState<string | null>(null);

  const handleTranscript = (text: string) => {
    setLastTranscript(text);
    processTranscript(text);
  };

  const pendingPayerName = snapshot.pendingAction?.proposedFields.payerName;
  const pendingPayer = pendingPayerName
    ? payers.find((p) => p.displayName.toLowerCase() === pendingPayerName.toLowerCase())
    : null;
  const resolvedPayerBalance = pendingPayer
    ? computePayerBalance(pendingPayer, workEntries, transactions)
    : null;

  const hasDraft = snapshot.pendingAction !== null;

  if (hasDraft) {
    return (
      <EntryReview
        snapshot={snapshot}
        resolvedPayerBalance={resolvedPayerBalance}
        lastTranscript={lastTranscript}
        knownPayers={payers}
        onSubmit={handleTranscript}
        onDiscard={() => {
          processTranscript("nahi cancel karo");
          setLastTranscript(null);
        }}
      />
    );
  }

  if (snapshot.state === "SUCCESS" && snapshot.queryAnswer) {
    return (
      <QueryResult
        answer={snapshot.queryAnswer}
        onDismiss={() => {
          acknowledge();
          setLastTranscript(null);
        }}
      />
    );
  }

  if (snapshot.state === "SUCCESS" && snapshot.lastSavedEntrySummary) {
    return (
      <SavedResult
        summary={snapshot.lastSavedEntrySummary}
        onRecordAnother={() => {
          acknowledge();
          setLastTranscript(null);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {lastTranscript && snapshot.assistantMessage && (
        <div role="status" className="hard-shadow flex flex-col gap-2 bg-surface p-5">
          <p className="font-bold">No entry saved / एंट्री दर्ज नहीं हुई</p>
          <p className="text-sm text-ink-secondary">Heard: “{lastTranscript}”</p>
          <p>{snapshot.assistantMessage}</p>
          <p className="text-sm text-ink-secondary">
            Try the payer’s name, the amount of work, the rate and any payment received.
          </p>
        </div>
      )}
      <RecordingPanel key={lastTranscript ?? "new"} initialText={lastTranscript ?? ""} onTranscript={handleTranscript} />
    </div>
  );
}
