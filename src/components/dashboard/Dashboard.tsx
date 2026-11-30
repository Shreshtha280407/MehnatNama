"use client";

import { useState } from "react";
import { Header } from "@/components/shared/Header";
import { VoiceInputCard } from "@/components/voice/VoiceInputCard";
import { AssistantPanel } from "@/components/conversation/AssistantPanel";
import { BalanceSummary } from "@/components/ledger/BalanceSummary";
import { LedgerList } from "@/components/ledger/LedgerList";
import { GuidedDemo } from "@/components/demo/GuidedDemo";
import { useConversationEngine } from "@/hooks/useConversationEngine";
import { computePayerBalance } from "@/lib/money/ledger";

export function Dashboard() {
  const [speakResponses, setSpeakResponses] = useState(false);
  const {
    snapshot,
    payers,
    workEntries,
    transactions,
    balances,
    isLoaded,
    processTranscript,
    acknowledge,
    resetDemoData,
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
        onResetDemoData={resetDemoData}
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

        <GuidedDemo onTranscript={processTranscript} />

        <section aria-labelledby="balance-heading">
          <h2 id="balance-heading" className="mb-3 text-lg font-semibold">
            Outstanding Balances
          </h2>
          {isLoaded && <BalanceSummary balances={balances} />}
        </section>

        <section aria-labelledby="ledger-heading">
          <h2 id="ledger-heading" className="mb-3 text-lg font-semibold">
            Ledger
          </h2>
          {isLoaded && <LedgerList payers={payers} workEntries={workEntries} transactions={transactions} />}
        </section>

        <p className="pb-4 text-center text-xs text-muted-foreground">
          Yeh worker dwara maintain kiya gaya record hai — employment, payment, ya legal entitlement ka
          independent praman nahi hai. Saara data sirf aapke is browser mein locally save hota hai.
        </p>
      </main>
    </div>
  );
}
