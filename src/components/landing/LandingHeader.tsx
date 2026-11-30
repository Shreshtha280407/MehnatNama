import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { BrandMark } from "./BrandMark";

export function LandingHeader() {
  return (
    <header className="landing-nav border-b-[length:var(--border-width)] border-border-color bg-paper">
      <div className="landing-nav-inner">
        <Link href="/" className="landing-brand font-display font-bold" aria-label="MehnatNama home">
          <BrandMark />
          <span>MehnatNama</span>
          <span className="landing-brand-hindi" lang="hi">मेहनतनामा</span>
        </Link>
        <nav className="landing-nav-links" aria-label="Main navigation">
          <a href="#how-it-works" className="landing-how-link">How it works</a>
          <Link href="/app" className={buttonVariants({ size: "sm" })}>
            Open the app
          </Link>
        </nav>
      </div>
    </header>
  );
}
