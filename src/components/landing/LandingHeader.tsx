import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function LandingHeader() {
  return (
    <header className="border-b-[length:var(--border-width)] border-border-color bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <p className="font-display text-xl font-bold">
          MehnatNama <span className="text-base font-normal text-ink-secondary">मेहनतनामा</span>
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/demo" className="text-sm font-bold uppercase text-ink-secondary hover:text-ink">
            Demo
          </Link>
          <Link href="/app" className={buttonVariants({ size: "sm" })}>
            Open the app
          </Link>
        </div>
      </div>
    </header>
  );
}
