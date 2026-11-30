"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { PayerLedger } from "@/components/ledger/PayerLedger";
import { useAppEngine } from "@/components/app/AppEngineProvider";

export default function PayerLedgerPage() {
  const params = useParams<{ payerId: string }>();
  const { payers, workEntries, transactions, disputeFlags, corrections, disputeRecord, isLoaded } =
    useAppEngine();

  if (!isLoaded) return <p className="text-ink-secondary">Loading…</p>;

  const payer = payers.find((p) => p.id === params.payerId);
  if (!payer) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-ink-secondary">This payer wasn&apos;t found in your saved records.</p>
        <Link href="/app/records" className="font-bold underline">
          Back to records
        </Link>
      </div>
    );
  }

  return (
    <PayerLedger
      payer={payer}
      workEntries={workEntries}
      transactions={transactions}
      disputeFlags={disputeFlags}
      corrections={corrections}
      onDispute={disputeRecord}
    />
  );
}
