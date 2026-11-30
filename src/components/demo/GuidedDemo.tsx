"use client";

import { useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AssistantPanel } from "@/components/conversation/AssistantPanel";
import { BalanceSummary } from "@/components/ledger/BalanceSummary";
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
 * delete the worker's real saved records in the main dashboard.
 */
export function GuidedDemo() {
  const [stepIndex, setStepIndex] = useState(0);
  const demo = useConversationEngine({ speakResponses: false, dbName: DEMO_DB_NAME });
  const finished = stepIndex >= DEMO_SCRIPT.length;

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

  return (
    <Card className="border-dashed border-2 border-primary/40 bg-accent/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles size={18} aria-hidden="true" className="text-primary" />
          Guided Demo
          <Badge variant="primary">Scripted — separate demo ledger, not live speech</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          Yeh ek clearly-labelled scripted walkthrough hai jo judges ko poora pipeline dikhata hai:
          extraction → calculation → correction → confirmation → saved ledger → balance query. Har
          step wahi deterministic engine se guzarta hai jo live voice/typed input use karta hai — lekin
          yeh apne alag, sandboxed demo database mein save hota hai, aapke real records mein nahi.
        </p>

        {!finished ? (
          <div className="flex flex-col gap-2 rounded-xl bg-card p-4">
            <p className="text-sm font-medium text-muted-foreground">
              Step {stepIndex + 1} of {DEMO_SCRIPT.length}: {DEMO_SCRIPT[stepIndex].label}
            </p>
            <p className="rounded-lg bg-muted px-3 py-2 font-mono text-sm">
              &ldquo;{DEMO_SCRIPT[stepIndex].transcript}&rdquo;
            </p>
          </div>
        ) : (
          <p className="text-sm font-medium text-primary">Demo poora ho gaya.</p>
        )}

        <div className="flex gap-2">
          <Button onClick={runStep} disabled={finished}>
            {finished ? "Demo Complete" : `Chalayein: Step ${stepIndex + 1}`}
          </Button>
          {stepIndex > 0 && (
            <Button variant="outline" onClick={() => setStepIndex(0)}>
              Demo Script Dobara Shuru Karein
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => {
              demo.wipeAllData();
              setStepIndex(0);
            }}
          >
            <Trash2 size={16} aria-hidden="true" /> Clear Demo Ledger
          </Button>
        </div>

        <AssistantPanel
          snapshot={demo.snapshot}
          resolvedPayerBalance={resolvedPayerBalance}
          onSubmit={demo.processTranscript}
          onAcknowledge={demo.acknowledge}
        />

        {demo.balances.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-medium text-muted-foreground">Demo ledger (sandboxed):</p>
            <BalanceSummary balances={demo.balances} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
