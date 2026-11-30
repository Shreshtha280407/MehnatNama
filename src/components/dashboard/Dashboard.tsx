"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { Header } from "@/components/shared/Header";
import { VoiceInputCard } from "@/components/voice/VoiceInputCard";
import { AssistantPanel } from "@/components/conversation/AssistantPanel";
import { BalanceSummary } from "@/components/ledger/BalanceSummary";
import { LedgerList } from "@/components/ledger/LedgerList";
import { StatementView } from "@/components/ledger/StatementView";
import { GuidedDemo } from "@/components/demo/GuidedDemo";
import { Button } from "@/components/ui/button";
import { useConversationEngine } from "@/hooks/useConversationEngine";
import { buildStatement, computePayerBalance } from "@/lib/money/ledger";

export function Dashboard() {
  const [speakResponses, setSpeakResponses] = useState(false);
  const [statementOpen, setStatementOpen] = useState(false);
  const {
    snapshot,
    payers,
    workEntries,
    transactions,
    disputeFlags,
    balances,
    isLoaded,
    processTranscript,
    acknowledge,
    wipeAllData,
    disputeRecord,
  } = useConversationEngine({ speakResponses });

  const pendingPayerName = snapshot.pendingAction?.proposedFields.payerName;
  const pendingPayer = pendingPayerName
    ? payers.find((p) => p.displayName.toLowerCase() === pendingPayerName.toLowerCase())
    : null;
  const resolvedPayerBalance = pendingPayer
    ? computePayerBalance(pendingPayer, workEntries, transactions)
    : null;

  return (
    <div className="flex min-h-full flex-col">
      <Header
        onDeleteAllRecords={wipeAllData}
        speakResponses={speakResponses}
        onToggleSpeak={setSpeakResponses}
      />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6">
        <VoiceInputCard onTranscript={processTranscript} />

        <AssistantPanel
          snapshot={snapshot}
          resolvedPayerBalance={resolvedPayerBalance}
          onSubmit={processTranscript}
          onAcknowledge={acknowledge}
        />

        <GuidedDemo />

        <section aria-labelledby="balance-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="balance-heading" className="text-lg font-semibold">
              Outstanding Balances
            </h2>
            <Button size="sm" variant="outline" onClick={() => setStatementOpen(true)}>
              <FileText size={16} aria-hidden="true" /> Statement
            </Button>
          </div>
          {isLoaded && <BalanceSummary balances={balances} />}
        </section>

        <section aria-labelledby="ledger-heading">
          <h2 id="ledger-heading" className="mb-3 text-lg font-semibold">
            Ledger
          </h2>
          {isLoaded && (
            <LedgerList
              payers={payers}
              workEntries={workEntries}
              transactions={transactions}
              disputeFlags={disputeFlags}
              onDispute={disputeRecord}
            />
          )}
        </section>

        <p className="pb-4 text-center text-xs text-muted-foreground">
          Yeh worker dwara maintain kiya gaya record hai — employment, payment, ya legal entitlement ka
          independent praman nahi hai. Saara data sirf aapke is browser mein locally save hota hai.
        </p>
      </main>

      {statementOpen && (
        <StatementView
          statement={buildStatement(payers, workEntries, transactions, new Date().toISOString())}
          onClose={() => setStatementOpen(false)}
        />
      )}
    </div>
  );
}
