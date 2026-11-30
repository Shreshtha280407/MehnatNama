"use client";

import { Printer, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPaiseAsRupees } from "@/lib/money/money";
import { formatDateForDisplay } from "@/lib/dates/dates";
import type { Statement } from "@/lib/money/ledger";

interface StatementViewProps {
  statement: Statement;
  onClose: () => void;
}

function buildShareText(statement: Statement): string {
  const lines = [
    "MehnatNama — Payment Statement / Bhugtan Vivran",
    `Generated: ${formatDateForDisplay(statement.generatedAt.slice(0, 10))}`,
    "",
    ...statement.balances.map(
      (b) =>
        `${b.payerName}: Earned ${formatPaiseAsRupees(b.totalEarnedPaise)} | Received ${formatPaiseAsRupees(b.totalReceivedPaise)} | Outstanding ${formatPaiseAsRupees(b.outstandingPaise)}`,
    ),
    "",
    `Total Outstanding / Kul Baaki: ${formatPaiseAsRupees(statement.grandTotalOutstandingPaise)}`,
    "",
    "This is a worker-maintained record, not independently verified proof of employment or payment.",
  ];
  return lines.join("\n");
}

export function StatementView({ statement, onClose }: StatementViewProps) {
  const shareText = buildShareText(statement);

  const handleWhatsAppShare = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-lg" data-print-root>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-primary">MehnatNama Statement</h2>
            <p className="text-sm text-muted-foreground">मेहनतनामा — भुगतान विवरण</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Band karein">
            <X size={18} aria-hidden="true" />
          </Button>
        </div>

        <p className="mb-4 text-sm text-muted-foreground">
          Generated on / Taareekh: {formatDateForDisplay(statement.generatedAt.slice(0, 10))}
        </p>

        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-muted p-3">
            <p className="text-xs text-muted-foreground">Total Earned / Kul Kamaya</p>
            <p className="text-lg font-bold">{formatPaiseAsRupees(statement.grandTotalEarnedPaise)}</p>
          </div>
          <div className="rounded-xl bg-muted p-3">
            <p className="text-xs text-muted-foreground">Total Received / Kul Mila</p>
            <p className="text-lg font-bold">{formatPaiseAsRupees(statement.grandTotalReceivedPaise)}</p>
          </div>
          <div className="rounded-xl bg-muted p-3">
            <p className="text-xs text-muted-foreground">Outstanding / Baaki</p>
            <p className="text-lg font-bold">{formatPaiseAsRupees(statement.grandTotalOutstandingPaise)}</p>
          </div>
        </div>

        <h3 className="mb-2 text-sm font-semibold">By Payer / Payer ke Hisaab Se</h3>
        <div className="mb-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="py-1.5 pr-2">Payer</th>
                <th className="py-1.5 pr-2">Earned</th>
                <th className="py-1.5 pr-2">Received</th>
                <th className="py-1.5">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {statement.balances.map((b) => (
                <tr key={b.payerId} className="border-b border-border last:border-0">
                  <td className="py-1.5 pr-2 font-medium">{b.payerName}</td>
                  <td className="py-1.5 pr-2">{formatPaiseAsRupees(b.totalEarnedPaise)}</td>
                  <td className="py-1.5 pr-2">{formatPaiseAsRupees(b.totalReceivedPaise)}</td>
                  <td className="py-1.5 font-semibold">{formatPaiseAsRupees(b.outstandingPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="mb-2 text-sm font-semibold">Itemized Entries / Vivaran</h3>
        <div className="mb-5 max-h-64 overflow-y-auto overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="py-1.5 pr-2">Date</th>
                <th className="py-1.5 pr-2">Payer</th>
                <th className="py-1.5 pr-2">Description</th>
                <th className="py-1.5">Amount</th>
              </tr>
            </thead>
            <tbody>
              {statement.lineItems.map((item) => (
                <tr key={item.id} className="border-b border-border last:border-0">
                  <td className="py-1.5 pr-2 whitespace-nowrap">{formatDateForDisplay(item.date)}</td>
                  <td className="py-1.5 pr-2">{item.payerName}</td>
                  <td className="py-1.5 pr-2">{item.description}</td>
                  <td className="py-1.5 whitespace-nowrap">{formatPaiseAsRupees(item.amountPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mb-5 text-xs text-muted-foreground">
          Yeh worker dwara maintain kiya gaya record hai — employment, payment, ya legal entitlement ka
          independent praman nahi hai. / This is a worker-maintained record, not independently verified
          proof of employment, payment, or legal entitlement.
        </p>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Print / Save as PDF
          </Button>
          <Button variant="outline" onClick={handleWhatsAppShare}>
            <Share2 size={16} aria-hidden="true" /> Share on WhatsApp
          </Button>
        </div>
      </div>
    </div>
  );
}
