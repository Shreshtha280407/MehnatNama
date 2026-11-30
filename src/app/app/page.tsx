"use client";

import { CaptureFlow } from "@/components/capture/CaptureFlow";
import { TotalOutstandingCard } from "@/components/app/TotalOutstandingCard";
import { PayersList } from "@/components/app/PayersList";
import { useAppEngine } from "@/components/app/AppEngineProvider";

export default function NewEntryPage() {
  const engine = useAppEngine();
  const isIdle = engine.snapshot.pendingAction === null;

  return (
    <div className="flex flex-col gap-6">
      {isIdle && engine.isLoaded && <TotalOutstandingCard balances={engine.balances} />}
      <CaptureFlow engine={engine} />
      {isIdle && engine.isLoaded && <PayersList balances={engine.balances} />}
    </div>
  );
}
