"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, MoreVertical, Pencil, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Money } from "@/components/ui/money";
import { computePayerBalance } from "@/lib/money/ledger";
import { formatDateForDisplay } from "@/lib/dates/dates";
import type { CorrectionEvent, DisputeFlag, MoneyTransaction, Payer, WorkEntry } from "@/types";

interface PayerLedgerProps {
  payer: Payer;
  workEntries: WorkEntry[];
  transactions: MoneyTransaction[];
  disputeFlags: DisputeFlag[];
  corrections: CorrectionEvent[];
  onDispute: (relatedRecordId: string, reason: string) => void;
}

type Filter = "all" | "work" | "money";

interface Row {
  id: string;
  date: string;
  kind: "WORK" | "PAYMENT" | "ADVANCE";
  description: string;
  amountPaise: number;
  wasCorrected: boolean;
}

export function PayerLedger({ payer, workEntries, transactions, disputeFlags, corrections, onDispute }: PayerLedgerProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [openActionsId, setOpenActionsId] = useState<string | null>(null);
  const [disputingId, setDisputingId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState("");

  const balance = computePayerBalance(payer, workEntries, transactions);
  const openDisputeIds = new Set(
    disputeFlags.filter((f) => f.status === "OPEN").map((f) => f.relatedRecordId),
  );

  const rows: Row[] = useMemo(() => {
    const correctedRecordIds = new Set(corrections.map((c) => c.relatedRecordId));
    const workRows: Row[] = workEntries
      .filter((e) => e.payerId === payer.id && e.status === "CONFIRMED")
      .map((e) => ({
        id: e.id,
        date: e.workDate,
        kind: "WORK" as const,
        description: `${e.quantity} ${e.unit} × ${e.workType}`,
        amountPaise: e.grossEarnedPaise,
        wasCorrected: correctedRecordIds.has(e.id),
      }));
    const moneyRows: Row[] = transactions
      .filter((t) => t.payerId === payer.id)
      .map((t) => ({
        id: t.id,
        date: t.transactionDate,
        kind: t.type === "ADVANCE" ? ("ADVANCE" as const) : ("PAYMENT" as const),
        description: t.notes || (t.type === "ADVANCE" ? "Advance received" : "Payment received"),
        amountPaise: t.amountPaise,
        wasCorrected: false,
      }));
    return [...workRows, ...moneyRows].sort((a, b) => b.date.localeCompare(a.date));
  }, [workEntries, transactions, payer.id, corrections]);

  const filteredRows = rows.filter((r) => {
    if (filter === "work") return r.kind === "WORK";
    if (filter === "money") return r.kind !== "WORK";
    return true;
  });

  const submitDispute = (rowId: string) => {
    const reason = disputeReason.trim();
    if (!reason) return;
    onDispute(rowId, reason);
    setDisputingId(null);
    setOpenActionsId(null);
    setDisputeReason("");
  };

  const kindChip = (kind: Row["kind"]) =>
    kind === "WORK" ? (
      <Chip variant="info">Work</Chip>
    ) : kind === "ADVANCE" ? (
      <Chip variant="warning">Advance</Chip>
    ) : (
      <Chip variant="accent">Payment</Chip>
    );

  return (
    <div className="flex flex-col gap-5">
      <Card large>
        <CardContent className="flex flex-col gap-2 pt-5">
          <h1 className="font-display text-2xl font-bold">{payer.displayName}</h1>
          {balance.outstandingPaise === 0 ? (
            <Chip variant="accent" icon={<CheckCircle2 size={12} aria-hidden="true" />}>
              Settled
            </Chip>
          ) : balance.outstandingPaise > 0 ? (
            <Chip variant="warning" icon={<Wallet size={12} aria-hidden="true" />}>
              Still due
            </Chip>
          ) : (
            <Chip variant="info">Overpaid</Chip>
          )}
          <Money paise={balance.outstandingPaise} absolute size="display" />
          <p className="text-sm text-ink-secondary">
            Total earned <Money paise={balance.totalEarnedPaise} size="sm" /> · Total received{" "}
            <Money paise={balance.totalReceivedPaise} size="sm" />
          </p>
        </CardContent>
      </Card>

      <div className="flex gap-2" role="tablist" aria-label="Filter entries">
        {(["all", "work", "money"] as const).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`h-11 rounded-[var(--radius)] border-[length:var(--border-width)] border-border-color px-4 text-sm font-bold capitalize ${
              filter === f ? "bg-primary text-chip-ink" : "bg-surface text-ink"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-bold">Entries</h2>
        </CardHeader>
        <CardContent>
          {filteredRows.length === 0 ? (
            <p className="text-ink-secondary">No entries in this filter.</p>
          ) : (
            <ul className="flex flex-col divide-y-[length:var(--border-width)] divide-border-color">
              {filteredRows.map((row) => {
                const isDisputed = openDisputeIds.has(row.id);
                const actionsOpen = openActionsId === row.id;
                return (
                  <li key={row.id} className="flex flex-col gap-2 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-bold">
                          {kindChip(row.kind)}
                          <Money paise={row.amountPaise} size="base" />
                          {isDisputed && (
                            <Chip variant="danger" icon={<AlertTriangle size={12} aria-hidden="true" />}>
                              Flagged
                            </Chip>
                          )}
                          {row.wasCorrected && (
                            <Chip variant="neutral" icon={<Pencil size={12} aria-hidden="true" />}>
                              Corrected before saving
                            </Chip>
                          )}
                        </p>
                        <p className="text-sm text-ink-secondary">
                          {formatDateForDisplay(row.date)} · {row.description}
                        </p>
                      </div>
                      {!isDisputed && (
                        <button
                          type="button"
                          aria-label="More actions"
                          aria-expanded={actionsOpen}
                          onClick={() => setOpenActionsId(actionsOpen ? null : row.id)}
                          className="flex h-11 w-11 items-center justify-center text-ink-secondary"
                        >
                          <MoreVertical size={18} aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {actionsOpen && !isDisputed && disputingId !== row.id && (
                      <div className="flex justify-end">
                        <Button size="sm" variant="ghost" onClick={() => setDisputingId(row.id)}>
                          <AlertTriangle size={14} aria-hidden="true" /> Report a problem
                        </Button>
                      </div>
                    )}

                    {disputingId === row.id && (
                      <div className="flex flex-col gap-2 bg-paper p-3 sm:flex-row sm:items-end">
                        <div className="flex-1">
                          <label className="text-xs font-bold" htmlFor={`dispute-${row.id}`}>
                            What&apos;s wrong with this entry?
                          </label>
                          <Input
                            id={`dispute-${row.id}`}
                            type="text"
                            value={disputeReason}
                            onChange={(event) => setDisputeReason(event.target.value)}
                            className="mt-1 h-10"
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => submitDispute(row.id)}>
                            Flag entry
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setDisputingId(null);
                              setDisputeReason("");
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
