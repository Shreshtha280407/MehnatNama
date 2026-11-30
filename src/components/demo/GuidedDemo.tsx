"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Sparkles, Trash2, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Money } from "@/components/ui/money";
import { EntryReview } from "@/components/capture/EntryReview";
import { QueryResult } from "@/components/capture/QueryResult";
import { SavedResult } from "@/components/capture/SavedResult";
import { useConversationEngine } from "@/hooks/useConversationEngine";
import { DEMO_DB_NAME } from "@/lib/storage/db";
import { computePayerBalance } from "@/lib/money/ledger";

interface DemoStep {
  label: string;
  transcript: string;
}

const DEMO_SCRIPT: DemoStep[] = [
  {
    label: "Worker describes today's piece-rate work and the payment received",
    transcript: "Aaj Sharma Garments ke 18 pieces silai kiye, 22 rupaye per piece, 150 rupaye mil gaye.",
  },
  {
    label: "Worker corrects the quantity before confirming",
    transcript: "18 nahi, 16 pieces the.",
  },
  {
    label: "Worker confirms — this is the only step that writes to the demo ledger",
    transcript: "Haan save karo.",
  },
  {
    label: "Worker asks the outstanding balance for this payer",
    transcript: "Sharma Garments se kitna baaki hai?",
  },
  {
    label: "Worker asks for a statement of saved records",
    transcript: "Mera hisaab banao.",
  },
];

/**
 * Fully self-contained: this runs its OWN useConversationEngine instance
 * bound to a separate IndexedDB database (DEMO_DB_NAME), so scripted demo
 * transcripts — and clearing the demo ledger — can never read, write, or
 * delete the worker's real saved records in the main app. Demo balances are
 * shown inline here (not via the real /app/records route) so a demo payer
 * can never be confused with a link into the real ledger.
 */
export function GuidedDemo() {
  const [stepIndex, setStepIndex] = useState(0);
  const demo = useConversationEngine({ speakResponses: false, dbName: DEMO_DB_NAME });
  const finished = stepIndex >= DEMO_SCRIPT.length;
  const lastTranscript = stepIndex > 0 ? DEMO_SCRIPT[stepIndex - 1].transcript : null;

  const pendingPayerName = demo.snapshot.pendingAction?.proposedFields.payerName;
  const pendingPayer = pendingPayerName
    ? demo.payers.find((p) => p.displayName.toLowerCase() === pendingPayerName.toLowerCase())
    : null;
  const resolvedPayerBalance = pendingPayer
    ? computePayerBalance(pendingPayer, demo.workEntries, demo.transactions)
    : null;

  const runStep = () => {
    if (finished) return;
    demo.processTranscript(DEMO_SCRIPT[stepIndex].transcript);
    setStepIndex((i) => i + 1);
  };

  const hasDraft = demo.snapshot.pendingAction !== null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display flex items-center gap-2 text-2xl font-bold">
          <Sparkles size={22} aria-hidden="true" />
          Guided demo / डेमो
        </h1>
        <Link href="/app" className={buttonVariants({ variant: "surface", size: "sm" })}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to my notebook
        </Link>
      </div>

      <Chip variant="primary" className="w-fit whitespace-normal text-left normal-case">
        Scripted walkthrough — a separate, sandboxed demo ledger. It never reads or changes your
        real records.
      </Chip>

      <Card>
        <CardHeader>
          <p className="font-display text-base font-bold">
            {!finished ? `Step ${stepIndex + 1} of ${DEMO_SCRIPT.length}` : "Demo complete"}
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {!finished ? (
            <div className="flex flex-col gap-2 bg-paper p-4">
              <p className="text-sm font-bold text-ink-secondary">{DEMO_SCRIPT[stepIndex].label}</p>
              <p className="bg-surface px-3 py-2 font-mono text-sm">
                &ldquo;{DEMO_SCRIPT[stepIndex].transcript}&rdquo;
              </p>
            </div>
          ) : (
            <p className="text-sm font-bold">Demo complete.</p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button onClick={runStep} disabled={finished}>
              {finished ? "Demo complete" : "Run this step"}
            </Button>
            {stepIndex > 0 && (
              <Button variant="surface" onClick={() => setStepIndex(0)}>
                Restart demo script
              </Button>
            )}
            <Button
              variant="surface"
              onClick={async () => {
                await demo.wipeAllData();
                setStepIndex(0);
              }}
            >
              <Trash2 size={16} aria-hidden="true" /> Clear demo ledger
            </Button>
          </div>
        </CardContent>
      </Card>

      {hasDraft && (
        <EntryReview
          snapshot={demo.snapshot}
          resolvedPayerBalance={resolvedPayerBalance}
          lastTranscript={lastTranscript}
          knownPayers={demo.payers}
          onSubmit={demo.processTranscript}
          onDiscard={() => demo.processTranscript("nahi cancel karo")}
        />
      )}

      {!hasDraft && demo.snapshot.state === "SUCCESS" && demo.snapshot.queryAnswer && (
        <QueryResult answer={demo.snapshot.queryAnswer} onDismiss={demo.acknowledge} />
      )}

      {!hasDraft && demo.snapshot.state === "SUCCESS" && demo.snapshot.lastSavedEntrySummary && (
        <SavedResult summary={demo.snapshot.lastSavedEntrySummary} onRecordAnother={demo.acknowledge} />
      )}

      {demo.balances.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-bold text-ink-secondary">Demo ledger (sandboxed)</p>
          {demo.balances.map((balance) => (
            <Card key={balance.payerId} className="flex flex-row items-center justify-between p-4">
              <span className="font-bold">{balance.payerName}</span>
              <span className="flex items-center gap-2">
                <Chip
                  variant={balance.outstandingPaise === 0 ? "accent" : "warning"}
                  icon={
                    balance.outstandingPaise === 0 ? (
                      <CheckCircle2 size={12} aria-hidden="true" />
                    ) : (
                      <Wallet size={12} aria-hidden="true" />
                    )
                  }
                >
                  {balance.outstandingPaise === 0 ? "Settled" : "Due"}
                </Chip>
                <Money paise={balance.outstandingPaise} absolute size="lg" />
              </span>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
