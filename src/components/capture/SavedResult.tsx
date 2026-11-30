"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";

interface SavedResultProps {
  summary: string;
  onRecordAnother: () => void;
}

export function SavedResult({ summary, onRecordAnother }: SavedResultProps) {
  return (
    <section aria-live="assertive" className="hard-shadow-lg flex flex-col gap-4 bg-accent p-5 text-chip-ink">
      <Chip variant="neutral" icon={<CheckCircle2 size={14} aria-hidden="true" />}>
        Entry saved
      </Chip>
      <p className="whitespace-pre-line text-lg font-bold">{summary}</p>
      <p className="text-base">
        Saved in this browser on this device. Open Records and choose the payer’s name to
        see this entry again.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button size="lg" onClick={onRecordAnother}>
          Record another entry
        </Button>
        <Link href="/app/records" className={buttonVariants({ variant: "surface" })}>
          View records
        </Link>
      </div>
    </section>
  );
}
