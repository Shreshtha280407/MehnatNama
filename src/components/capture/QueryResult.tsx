"use client";

import { Info } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { Button } from "@/components/ui/button";

interface QueryResultProps {
  answer: string;
  onDismiss: () => void;
}

/**
 * A read-only answer to a balance/history question — deliberately styled
 * apart from EntryReview/SavedResult so it can never be mistaken for a save.
 * Balances come from saved records: this card only ever reads them, it
 * never re-derives a figure from the spoken sentence that produced it.
 */
export function QueryResult({ answer, onDismiss }: QueryResultProps) {
  return (
    <section aria-live="polite" className="hard-shadow flex flex-col gap-3 bg-paper p-5">
      <Chip variant="info" icon={<Info size={14} aria-hidden="true" />}>
        Answer only — nothing was saved
      </Chip>
      <p className="whitespace-pre-line text-lg font-bold">{answer}</p>
      <Button variant="surface" size="sm" className="self-start" onClick={onDismiss}>
        Close
      </Button>
    </section>
  );
}
