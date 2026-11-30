"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { TotalOutstandingCard } from "@/components/app/TotalOutstandingCard";
import { PayersList } from "@/components/app/PayersList";
import { StatementView } from "@/components/ledger/StatementView";
import { Button } from "@/components/ui/button";
import { useAppEngine } from "@/components/app/AppEngineProvider";
import { buildStatement } from "@/lib/money/ledger";

export default function RecordsPage() {
  const [statementOpen, setStatementOpen] = useState(false);
  const { payers, workEntries, transactions, balances, isLoaded } = useAppEngine();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl font-bold">Records / रिकॉर्ड</h1>
        <Button size="sm" variant="surface" onClick={() => setStatementOpen(true)} disabled={payers.length === 0}>
          <FileText size={16} aria-hidden="true" /> Open statement
        </Button>
      </div>

      <p className="text-base text-ink-secondary">
        Your saved entries are grouped by payer. Choose a name to see their work and
        payment history. Records are stored in this browser on this device.
      </p>

      {!isLoaded ? (
        <p className="text-ink-secondary">Loading…</p>
      ) : (
        <>
          <TotalOutstandingCard balances={balances} />
          <PayersList balances={balances} />
        </>
      )}

      {statementOpen && (
        <StatementView
          statement={buildStatement(payers, workEntries, transactions, new Date().toISOString())}
          onClose={() => setStatementOpen(false)}
        />
      )}
    </div>
  );
}
