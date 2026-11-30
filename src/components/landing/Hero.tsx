import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Money } from "@/components/ui/money";
import { AlertTriangle } from "lucide-react";

function SampleEntryCard() {
  return (
    <div className="hard-shadow-lg mx-auto flex w-full max-w-sm -rotate-1 transform flex-col gap-3 bg-surface p-6">
      <Chip variant="warning" icon={<AlertTriangle size={12} aria-hidden="true" />}>
        Not saved yet
      </Chip>
      <p className="font-display text-xl font-bold">Sharma Garments</p>
      <div className="flex items-baseline justify-between text-base">
        <span className="text-ink-secondary">18 pieces × ₹22</span>
        <Money paise={39600} size="base" />
      </div>
      <div className="flex flex-col gap-1.5 border-t-[length:var(--border-width)] border-border-color pt-3">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-ink-secondary">Earned</span>
          <Money paise={39600} size="base" />
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-ink-secondary">Received</span>
          <Money paise={15000} size="base" />
        </div>
        <div className="flex items-baseline justify-between">
          <span className="font-bold">Still due</span>
          <Money paise={24600} size="lg" />
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-14 sm:py-20">
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col items-start gap-5">
          <h1 className="font-display text-4xl font-bold leading-[1.05] sm:text-6xl">
            Say your work.
            <br />
            Check it. Save it.
          </h1>
          <p className="max-w-xl text-lg text-ink-secondary">
            अपना काम बोलें। जाँचें। दर्ज करें। — speak or type what you did and what you were
            paid, confirm the numbers, and keep your own hisaab on this device.
          </p>
          <Link href="/app" className={buttonVariants({ size: "lg" })}>
            Open the app
          </Link>
        </div>
        <SampleEntryCard />
      </div>
    </section>
  );
}
