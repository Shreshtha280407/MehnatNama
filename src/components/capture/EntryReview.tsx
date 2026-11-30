"use client";

import { useState } from "react";
import { AlertCircle, AlertTriangle, ArrowRight, ChevronDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Money } from "@/components/ui/money";
import { Field, Input } from "@/components/ui/field";
import { computeProposal } from "@/lib/conversation/stateMachine";
import { formatPaiseAsRupees } from "@/lib/money/money";
import { formatDateForDisplay } from "@/lib/dates/dates";
import type { ConversationSnapshot } from "@/lib/conversation/types";
import type { PayerBalance } from "@/lib/money/ledger";
import type { Payer, ProposedFields } from "@/types";

interface EntryReviewProps {
  snapshot: ConversationSnapshot;
  resolvedPayerBalance: PayerBalance | null;
  lastTranscript: string | null;
  knownPayers: Payer[];
  onSubmit: (text: string) => void;
  onDiscard: () => void;
}

const CORRECTION_FIELD_LABEL: Record<string, string> = {
  payerName: "Payer",
  quantity: "Quantity",
  ratePaise: "Rate",
  paymentAmountPaise: "Payment",
  advanceAmountPaise: "Advance",
};

const PAISE_FIELDS = new Set(["ratePaise", "paymentAmountPaise", "advanceAmountPaise"]);

function formatCorrectionValue(field: string, raw: string): string {
  if (!raw) return "—";
  if (PAISE_FIELDS.has(field)) {
    const n = Number(raw);
    return Number.isFinite(n) ? formatPaiseAsRupees(n) : raw;
  }
  return raw;
}

function FieldRow({
  label,
  value,
  missing,
  missingHint,
  missingAction,
}: {
  label: string;
  value?: string;
  missing?: boolean;
  missingHint?: string;
  missingAction?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 border-b-[length:var(--border-width)] border-border-color py-3 last:border-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <dt className="text-sm font-bold text-ink-secondary">{label}</dt>
        {missing ? (
          <dd>
            <Chip variant="warning" icon={<AlertTriangle size={12} aria-hidden="true" />}>
              Needs a value
            </Chip>
          </dd>
        ) : (
          <dd className="text-right text-base font-bold">{value}</dd>
        )}
      </div>
      {missing && missingHint && <p className="text-sm text-ink-secondary">{missingHint}</p>}
      {missing && missingAction}
    </div>
  );
}

const MISSING_QUESTIONS: Record<string, string> = {
  payerName: "Who did you do this work for?",
  quantity: "How many pieces did you complete?",
  ratePaise: "How much did you earn per piece?",
  paymentAmountPaise: "How much were you paid?",
  advanceAmountPaise: "How much advance did you receive?",
};

export function EntryReview({
  snapshot,
  resolvedPayerBalance,
  lastTranscript,
  knownPayers,
  onSubmit,
  onDiscard,
}: EntryReviewProps) {
  const [correction, setCorrection] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);
  const { pendingAction, pendingCorrections, state, error } = snapshot;
  if (!pendingAction) return null;

  const fields: ProposedFields = pendingAction.proposedFields;
  const missing = new Set(pendingAction.missingFields);
  const isWork = pendingAction.actionType === "CREATE_WORK_ENTRY";
  const isPayment = pendingAction.actionType === "RECORD_PAYMENT";
  const isAdvance = pendingAction.actionType === "RECORD_ADVANCE";
  const proposal = computeProposal(fields, {
    resolvedPayerBalance,
    workHistory: [],
    statement: null,
  });
  const hasEarning = fields.quantity !== undefined && fields.ratePaise !== undefined;
  const canSave = state === "AWAITING_CONFIRMATION" && missing.size === 0;
  const isSaving = state === "SAVING";
  const isSaveFailed = state === "ERROR";
  const unit = fields.unit ?? "piece";

  const relevantCorrections = pendingCorrections.filter(
    (c) => c.relatedRecordId === pendingAction.operationId,
  );

  const submitCorrection = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = correction.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    setCorrection("");
  };

  return (
    <section
      aria-labelledby="review-heading"
      className="hard-shadow-lg flex flex-col gap-5 bg-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="review-heading" className="font-display text-xl font-bold">
          Check your entry / जाँचें
        </h2>
        <Chip variant="warning" icon={<AlertTriangle size={14} aria-hidden="true" />}>
          Not saved yet
        </Chip>
      </div>

      <p className="text-sm text-ink-secondary">
        This is a draft. Check the details, then press Save entry above or below.
        Your saved entry will appear in Records under the payer’s name.
      </p>

      {relevantCorrections.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {relevantCorrections.map((c) => (
            <Chip key={c.id} variant="info" icon={<ArrowRight size={12} aria-hidden="true" />}>
              {CORRECTION_FIELD_LABEL[c.field] ?? c.field}: {formatCorrectionValue(c.field, c.before)} →{" "}
              {formatCorrectionValue(c.field, c.after)}
            </Chip>
          ))}
        </div>
      )}

      <div>
        <h3 className="mb-1 text-sm font-bold uppercase tracking-wide text-ink-secondary">
          {isWork ? "Work" : "Payment or advance"}
        </h3>
        <dl>
          <FieldRow
            label="Who the work was for"
            value={fields.payerName}
            missing={missing.has("payerName")}
            missingHint={MISSING_QUESTIONS.payerName}
            missingAction={
              knownPayers.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {knownPayers.slice(0, 6).map((payer) => (
                    <button key={payer.id} type="button" onClick={() => onSubmit(payer.displayName)}>
                      <Chip variant="neutral">{payer.displayName}</Chip>
                    </button>
                  ))}
                </div>
              )
            }
          />
          {isWork && (
            <>
              <FieldRow
                label="Work date"
                value={fields.workDate ? formatDateForDisplay(fields.workDate) : undefined}
              />
              {fields.workType && <FieldRow label="Work type" value={fields.workType} />}
              <FieldRow
                label="Quantity"
                value={fields.quantity !== undefined ? `${fields.quantity} ${unit}` : undefined}
                missing={missing.has("quantity")}
                missingHint={MISSING_QUESTIONS.quantity}
              />
              <FieldRow
                label="Rate per unit"
                value={
                  fields.ratePaise !== undefined
                    ? `${formatPaiseAsRupees(fields.ratePaise)} / ${unit}`
                    : undefined
                }
                missing={missing.has("ratePaise")}
                missingHint={MISSING_QUESTIONS.ratePaise}
              />
            </>
          )}
          {(isPayment || fields.paymentAmountPaise !== undefined) && (
            <FieldRow
              label="Amount (payment)"
              value={
                fields.paymentAmountPaise !== undefined
                  ? formatPaiseAsRupees(fields.paymentAmountPaise)
                  : undefined
              }
              missing={missing.has("paymentAmountPaise")}
              missingHint={MISSING_QUESTIONS.paymentAmountPaise}
            />
          )}
          {(isAdvance || fields.advanceAmountPaise !== undefined) && (
            <FieldRow
              label="Amount (advance)"
              value={
                fields.advanceAmountPaise !== undefined
                  ? formatPaiseAsRupees(fields.advanceAmountPaise)
                  : undefined
              }
              missing={missing.has("advanceAmountPaise")}
              missingHint={MISSING_QUESTIONS.advanceAmountPaise}
            />
          )}
        </dl>
      </div>

      <div className="bg-paper p-4">
        <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-ink-secondary">Preview</h3>
        <dl className="flex flex-col gap-2">
          {hasEarning && (
            <div className="flex items-baseline justify-between">
              <dt className="text-sm">Earned for this entry</dt>
              <Money paise={proposal.newEarnedPaise} size="lg" />
            </div>
          )}
          {fields.paymentAmountPaise !== undefined && (
            <div className="flex items-baseline justify-between">
              <dt className="text-sm">Received with this entry</dt>
              <Money paise={fields.paymentAmountPaise} size="lg" />
            </div>
          )}
          {fields.advanceAmountPaise !== undefined && (
            <div className="flex items-baseline justify-between">
              <dt className="text-sm">Advance with this entry</dt>
              <Money paise={fields.advanceAmountPaise} size="lg" />
            </div>
          )}
          {missing.size === 0 && (
            <div className="flex items-baseline justify-between border-t-[length:var(--border-width)] border-border-color pt-2">
              <dt className="text-base font-bold">Total still due after saving</dt>
              <Money paise={proposal.outstandingPaise} absolute size="lg" />
            </div>
          )}
          {missing.size === 0 && (
            <p className="text-right text-sm text-ink-secondary">
              {proposal.outstandingPaise > 0
                ? "Still due"
                : proposal.outstandingPaise === 0
                  ? "Settled"
                  : "Received more than earned"}
            </p>
          )}
        </dl>
      </div>

      {state === "CLARIFYING" && snapshot.assistantMessage && (
        <p className="text-sm italic text-ink-secondary" aria-live="polite">
          {snapshot.assistantMessage}
        </p>
      )}

      <form onSubmit={submitCorrection} className="flex flex-col gap-2">
        <Field label="Change something" htmlFor="correction-input" hint="Say or type the correction the same way you'd say it out loud.">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="correction-input"
              type="text"
              value={correction}
              onChange={(event) => setCorrection(event.target.value)}
              placeholder='e.g. "18 nahi, 16 pieces the"'
              disabled={isSaving}
              className="flex-1"
            />
            <Button type="submit" variant="surface" disabled={isSaving || !correction.trim()}>
              Update entry
            </Button>
          </div>
        </Field>
      </form>

      {lastTranscript && (
        <details
          className="bg-paper px-4 py-3 text-sm"
          open={showTranscript}
          onToggle={(event) => setShowTranscript((event.target as HTMLDetailsElement).open)}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between font-bold">
            See what we heard
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={showTranscript ? "rotate-180 transition-transform" : "transition-transform"}
            />
          </summary>
          <p className="mt-2 whitespace-pre-line text-ink-secondary">&ldquo;{lastTranscript}&rdquo;</p>
        </details>
      )}

      {isSaveFailed && (
        <div className="hard-shadow flex flex-col gap-2 bg-surface p-4">
          <p className="flex items-center gap-2 font-bold text-danger-text">
            <AlertCircle size={18} aria-hidden="true" />
            We couldn&apos;t save this entry
          </p>
          {error && <p className="text-sm text-danger-text">{error}</p>}
        </div>
      )}

      <div className="entry-review-actions flex flex-col gap-3 sm:flex-row sm:items-center" aria-live="assertive">
        {isSaveFailed ? (
          <>
            <Button size="lg" onClick={() => onSubmit("haan save karo")}>
              Try saving again
            </Button>
            <Button variant="ghost" onClick={onDiscard}>
              Discard draft
            </Button>
          </>
        ) : (
          <>
            <Button size="lg" disabled={!canSave || isSaving} onClick={() => onSubmit("haan save karo")}>
              {isSaving ? (
                <>
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                "Save entry"
              )}
            </Button>
            <Button variant="ghost" disabled={isSaving} onClick={onDiscard}>
              Discard draft
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
