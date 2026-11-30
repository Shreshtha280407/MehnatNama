"use client";

import { useEffect, useRef } from "react";
import { Printer, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPaiseAsRupees } from "@/lib/money/money";
import { formatDateForDisplay } from "@/lib/dates/dates";
import type { Statement } from "@/lib/money/ledger";

interface StatementViewProps {
  statement: Statement;
  onClose: () => void;
}

const NOTE =
  "This is a worker-maintained record, not independently verified proof of employment, payment, or legal entitlement.";

function buildShareText(statement: Statement): string {
  const lines = [
    "MehnatNama — मेहनतनामा",
    `Generated on: ${formatDateForDisplay(statement.generatedAt.slice(0, 10))}`,
    "",
    ...statement.balances.map(
      (b) =>
        `${b.payerName}: Earned ${formatPaiseAsRupees(b.totalEarnedPaise)} | Received ${formatPaiseAsRupees(b.totalReceivedPaise)} | Outstanding ${formatPaiseAsRupees(b.outstandingPaise)}`,
    ),
    "",
    `Total outstanding: ${formatPaiseAsRupees(statement.grandTotalOutstandingPaise)}`,
    "",
    NOTE,
  ];
  return lines.join("\n");
}

export function StatementView({ statement, onClose }: StatementViewProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const shareText = buildShareText(statement);

  useEffect(() => {
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();
    return () => {
      previouslyFocusedRef.current?.focus?.();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleWhatsAppShare = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="statement-title"
        className="hard-shadow-lg w-full max-w-2xl bg-surface p-6"
        data-print-root
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 id="statement-title" className="font-display text-xl font-bold">
              Statement
            </h2>
            <p className="text-sm text-ink-secondary">मेहनतनामा — भुगतान विवरण</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close / बंद करें"
            className="flex h-11 w-11 items-center justify-center border-[length:var(--border-width)] border-border-color bg-surface"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <p className="mb-2 text-sm text-ink-secondary">This statement includes every saved payer.</p>
        <p className="mb-4 text-sm text-ink-secondary">
          Generated on: {formatDateForDisplay(statement.generatedAt.slice(0, 10))}
        </p>

        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="hard-shadow bg-paper p-3">
            <p className="text-xs text-ink-secondary">Total earned</p>
            <p className="text-lg font-bold">{formatPaiseAsRupees(statement.grandTotalEarnedPaise)}</p>
          </div>
          <div className="hard-shadow bg-paper p-3">
            <p className="text-xs text-ink-secondary">Total received</p>
            <p className="text-lg font-bold">{formatPaiseAsRupees(statement.grandTotalReceivedPaise)}</p>
          </div>
          <div className="hard-shadow bg-paper p-3">
            <p className="text-xs text-ink-secondary">Outstanding</p>
            <p className="text-lg font-bold">{formatPaiseAsRupees(statement.grandTotalOutstandingPaise)}</p>
          </div>
        </div>

        <h3 className="mb-2 text-sm font-bold">By payer</h3>
        <div className="mb-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-[length:var(--border-width)] border-border-color text-left text-ink-secondary">
                <th scope="col" className="py-1.5 pr-2">
                  Payer
                </th>
                <th scope="col" className="py-1.5 pr-2">
                  Earned
                </th>
                <th scope="col" className="py-1.5 pr-2">
                  Received
                </th>
                <th scope="col" className="py-1.5">
                  Outstanding
                </th>
              </tr>
            </thead>
            <tbody>
              {statement.balances.map((b) => (
                <tr key={b.payerId} className="border-b border-border-color last:border-0">
                  <td className="py-1.5 pr-2 font-bold">{b.payerName}</td>
                  <td className="py-1.5 pr-2">{formatPaiseAsRupees(b.totalEarnedPaise)}</td>
                  <td className="py-1.5 pr-2">{formatPaiseAsRupees(b.totalReceivedPaise)}</td>
                  <td className="py-1.5 font-bold">{formatPaiseAsRupees(b.outstandingPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="mb-2 text-sm font-bold">Itemized entries</h3>
        <div className="mb-5 max-h-64 overflow-y-auto overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-[length:var(--border-width)] border-border-color text-left text-ink-secondary">
                <th scope="col" className="py-1.5 pr-2">
                  Date
                </th>
                <th scope="col" className="py-1.5 pr-2">
                  Payer
                </th>
                <th scope="col" className="py-1.5 pr-2">
                  Description
                </th>
                <th scope="col" className="py-1.5">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {statement.lineItems.map((item) => (
                <tr key={item.id} className="border-b border-border-color last:border-0">
                  <td className="py-1.5 pr-2 whitespace-nowrap">{formatDateForDisplay(item.date)}</td>
                  <td className="py-1.5 pr-2">{item.payerName}</td>
                  <td className="py-1.5 pr-2">{item.description}</td>
                  <td className="py-1.5 whitespace-nowrap">{formatPaiseAsRupees(item.amountPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mb-5 text-xs text-ink-secondary">{NOTE}</p>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Print / Save as PDF
          </Button>
          <Button variant="surface" onClick={handleWhatsAppShare}>
            <Share2 size={16} aria-hidden="true" /> Share on WhatsApp
          </Button>
        </div>
      </div>
    </div>
  );
}
