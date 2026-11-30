"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPaiseAsRupees } from "@/lib/money/money";
import { formatDateForDisplay } from "@/lib/dates/dates";
import { buildStatement } from "@/lib/money/ledger";
import type { DisputeFlag, MoneyTransaction, Payer, WorkEntry } from "@/types";

interface LedgerListProps {
  payers: Payer[];
  workEntries: WorkEntry[];
  transactions: MoneyTransaction[];
  disputeFlags: DisputeFlag[];
  onDispute: (relatedRecordId: string, reason: string) => void;
}

export function LedgerList({
  payers,
  workEntries,
  transactions,
  disputeFlags,
  onDispute,
}: LedgerListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [disputingId, setDisputingId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState("");

  const statement = buildStatement(payers, workEntries, transactions, new Date().toISOString());
  const openDisputeIds = new Set(
    disputeFlags.filter((flag) => flag.status === "OPEN").map((flag) => flag.relatedRecordId),
  );

  const filteredItems = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return statement.lineItems.filter((item) => {
      if (normalizedQuery && !item.payerName.toLowerCase().includes(normalizedQuery)) return false;
      if (dateFrom && item.date < dateFrom) return false;
      if (dateTo && item.date > dateTo) return false;
      return true;
    });
  }, [statement.lineItems, searchQuery, dateFrom, dateTo]);

  const items = [...filteredItems].reverse();
  const isFiltered = searchQuery.trim() !== "" || dateFrom !== "" || dateTo !== "";

  const submitDispute = (itemId: string) => {
    const reason = disputeReason.trim();
    if (!reason) return;
    onDispute(itemId, reason);
    setDisputingId(null);
    setDisputeReason("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Work &amp; Payment History</CardTitle>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Payer dhundein..."
              aria-label="Payer ke naam se dhundein"
              className="h-11 w-full rounded-xl border border-border bg-card pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="flex gap-2">
            <label className="flex flex-col text-xs text-muted-foreground">
              Se
              <input
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                aria-label="Shuru ki taareekh"
                className="h-11 rounded-xl border border-border bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="flex flex-col text-xs text-muted-foreground">
              Tak
              <input
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                aria-label="Aakhri taareekh"
                className="h-11 rounded-xl border border-border bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-muted-foreground">
            {isFiltered ? "Is filter se koi entry nahi mili." : "Abhi tak koi saved entry nahi hai."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <ul className="flex flex-col divide-y divide-border">
              {items.map((item) => {
                const isDisputed = openDisputeIds.has(item.id);
                return (
                  <li key={item.id} className="flex flex-col gap-2 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="flex items-center gap-2 font-medium">
                          {item.payerName}
                          {isDisputed && (
                            <Badge variant="danger">
                              <AlertTriangle size={12} aria-hidden="true" /> Disputed
                            </Badge>
                          )}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {formatDateForDisplay(item.date)} · {item.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <Badge
                          variant={item.kind === "WORK" ? "primary" : item.kind === "ADVANCE" ? "warning" : "success"}
                        >
                          {item.kind === "WORK" ? "Kaam" : item.kind === "ADVANCE" ? "Advance" : "Payment"}
                        </Badge>
                        <span className="font-semibold">{formatPaiseAsRupees(item.amountPaise)}</span>
                      </div>
                    </div>

                    {disputingId === item.id ? (
                      <div className="flex flex-col gap-2 rounded-xl bg-muted p-3 sm:flex-row sm:items-end">
                        <div className="flex-1">
                          <label className="text-xs text-muted-foreground" htmlFor={`dispute-reason-${item.id}`}>
                            Dispute ka reason (jaise: rate ghalat hai, payment kam mila)
                          </label>
                          <input
                            id={`dispute-reason-${item.id}`}
                            type="text"
                            value={disputeReason}
                            onChange={(event) => setDisputeReason(event.target.value)}
                            className="mt-1 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => submitDispute(item.id)}>
                            Dispute Karein
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setDisputingId(null);
                              setDisputeReason("");
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      !isDisputed && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="self-start text-danger"
                          onClick={() => setDisputingId(item.id)}
                        >
                          <AlertTriangle size={14} aria-hidden="true" /> Dispute Karein
                        </Button>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
