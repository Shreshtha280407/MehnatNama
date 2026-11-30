"use client";

import { CheckCircle2, HelpCircle, MessageCircle, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { computeProposal } from "@/lib/conversation/stateMachine";
import { formatPaiseAsRupees } from "@/lib/money/money";
import type { ConversationSnapshot } from "@/lib/conversation/types";
import type { PayerBalance } from "@/lib/money/ledger";

interface AssistantPanelProps {
  snapshot: ConversationSnapshot;
  resolvedPayerBalance: PayerBalance | null;
  onSubmit: (text: string) => void;
  onAcknowledge: () => void;
}

export function AssistantPanel({
  snapshot,
  resolvedPayerBalance,
  onSubmit,
  onAcknowledge,
}: AssistantPanelProps) {
  if (snapshot.state === "IDLE" && !snapshot.assistantMessage) return null;

  const { pendingAction, assistantMessage, state, error } = snapshot;
  const fields = pendingAction?.proposedFields;
  const proposal = fields ? computeProposal(fields, { resolvedPayerBalance, workHistory: [], statement: null }) : null;

  return (
    <Card
      className={
        state === "ERROR"
          ? "border-danger"
          : state === "SUCCESS"
            ? "border-primary"
            : "border-border"
      }
    >
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {state === "ERROR" && <XCircle className="text-danger" size={20} aria-hidden="true" />}
          {state === "SUCCESS" && <CheckCircle2 className="text-primary" size={20} aria-hidden="true" />}
          {(state === "CLARIFYING" || state === "AWAITING_CONFIRMATION") && (
            <HelpCircle className="text-warning" size={20} aria-hidden="true" />
          )}
          {state === "SAVING" && <MessageCircle size={20} aria-hidden="true" />}
          MehnatNama Assistant
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="whitespace-pre-line text-base" aria-live="assertive">
          {assistantMessage}
        </p>

        {error && (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        )}

        {pendingAction && (
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-muted p-4 text-sm sm:grid-cols-4">
            {fields?.payerName && (
              <div>
                <dt className="text-muted-foreground">Payer</dt>
                <dd className="font-semibold">{fields.payerName}</dd>
              </div>
            )}
            {fields?.quantity !== undefined && (
              <div>
                <dt className="text-muted-foreground">Quantity</dt>
                <dd className="font-semibold">
                  {fields.quantity} {fields.unit}
                </dd>
              </div>
            )}
            {fields?.ratePaise !== undefined && (
              <div>
                <dt className="text-muted-foreground">Rate</dt>
                <dd className="font-semibold">{formatPaiseAsRupees(fields.ratePaise)}/piece</dd>
              </div>
            )}
            {proposal && proposal.newEarnedPaise > 0 && (
              <div>
                <dt className="text-muted-foreground">Earned</dt>
                <dd className="font-semibold">{formatPaiseAsRupees(proposal.newEarnedPaise)}</dd>
              </div>
            )}
            {fields?.paymentAmountPaise !== undefined && (
              <div>
                <dt className="text-muted-foreground">Received</dt>
                <dd className="font-semibold">{formatPaiseAsRupees(fields.paymentAmountPaise)}</dd>
              </div>
            )}
            {fields?.advanceAmountPaise !== undefined && (
              <div>
                <dt className="text-muted-foreground">Advance</dt>
                <dd className="font-semibold">{formatPaiseAsRupees(fields.advanceAmountPaise)}</dd>
              </div>
            )}
            {proposal && (
              <div>
                <dt className="text-muted-foreground">Outstanding</dt>
                <dd className="font-semibold">{formatPaiseAsRupees(proposal.outstandingPaise)}</dd>
              </div>
            )}
            {pendingAction.missingFields.length > 0 && (
              <div className="col-span-full">
                <Badge variant="warning">Missing: {pendingAction.missingFields.join(", ")}</Badge>
              </div>
            )}
          </dl>
        )}

        {state === "AWAITING_CONFIRMATION" && (
          <div className="flex gap-3">
            <Button variant="primary" onClick={() => onSubmit("haan save karo")}>
              Haan, Save Karein
            </Button>
            <Button variant="outline" onClick={() => onSubmit("nahi cancel karo")}>
              Cancel Karein
            </Button>
          </div>
        )}

        {(state === "SUCCESS" || state === "ERROR") && (
          <Button variant="secondary" onClick={onAcknowledge}>
            Theek Hai
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
