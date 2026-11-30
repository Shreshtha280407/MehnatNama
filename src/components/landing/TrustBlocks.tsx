import { HardDrive, ShieldAlert } from "lucide-react";

export function TrustBlocks() {
  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-14">
      <div className="grid items-start gap-6 sm:grid-cols-2">
        <div className="hard-shadow flex flex-col gap-3 bg-accent p-6 text-chip-ink">
          <span className="flex h-11 w-11 items-center justify-center border-[length:var(--border-width)] border-border-color bg-surface text-ink">
            <HardDrive size={20} aria-hidden="true" />
          </span>
          <h2 className="font-display text-xl font-bold">Your data stays on your device</h2>
          <p className="text-base">
            Saved on this device only. Nothing is saved until you confirm it. There is no account,
            no cloud backup, and nothing is sent to any payer. Clearing this browser&apos;s data
            removes it.
          </p>
        </div>
        <div className="hard-shadow flex flex-col gap-3 bg-surface p-6">
          <span className="flex h-11 w-11 items-center justify-center border-[length:var(--border-width)] border-border-color bg-warning text-chip-ink">
            <ShieldAlert size={20} aria-hidden="true" />
          </span>
          <h2 className="font-display text-xl font-bold">What it can&apos;t do yet</h2>
          <ul className="list-disc space-y-1 pl-5 text-base text-ink-secondary">
            <li>It does not move money — no bank transfer, no UPI payment.</li>
            <li>It does not verify anything with an employer or payer.</li>
            <li>Speech may be processed by your browser&apos;s own speech service, which can need an internet connection.</li>
            <li>Records live in this browser only — switching devices or browsers does not carry them over.</li>
            <li>A statement is your own record, not independently verified by anyone.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
