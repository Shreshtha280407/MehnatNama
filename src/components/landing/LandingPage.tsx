import { LandingHeader } from "./LandingHeader";
import { Hero } from "./Hero";
import { ThreeStepVisual } from "./ThreeStepVisual";
import { TrustBlocks } from "./TrustBlocks";
import { LandingFooter } from "./LandingFooter";

export function LandingPage() {
  return (
    <div className="flex min-h-full flex-col bg-paper">
      <LandingHeader />
      <main className="flex-1">
        <Hero />
        <ThreeStepVisual />
        <TrustBlocks />
      </main>
      <LandingFooter />
    </div>
  );
}
