"use client";

import { CaptureFlow } from "@/components/capture/CaptureFlow";
import { TotalOutstandingCard } from "@/components/app/TotalOutstandingCard";
import { PayersList } from "@/components/app/PayersList";
import { useAppEngine } from "@/components/app/AppEngineProvider";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2, Save } from "lucide-react";

export default function NewEntryPage() {
  const engine = useAppEngine();
  const isIdle = engine.snapshot.pendingAction === null;
  const canSave = engine.snapshot.state === "AWAITING_CONFIRMATION" &&
    engine.snapshot.pendingAction !== null && engine.snapshot.pendingAction.missingFields.length === 0;
  const isSaving = engine.snapshot.state === "SAVING";
  const saved = engine.snapshot.state === "SUCCESS" && Boolean(engine.snapshot.lastSavedEntrySummary);

  return (
    <div className={isIdle ? "entry-workspace" : "entry-workspace has-draft"}>
      <div className="entry-toolbar">
        <p id="entry-save-help" className="text-sm text-ink-secondary" aria-live="polite">
          {saved
            ? "Saved on this device. Open Records to see your entry."
            : isSaving
              ? "Saving your entry…"
              : canSave
                ? "Check the details below, then press Save entry."
                : engine.snapshot.pendingAction
                  ? "Fill in the missing details below to enable saving."
                  : "Speak or type your work first. Check the details before saving."}
        </p>
        <Button
          size="lg"
          disabled={!canSave || isSaving}
          onClick={() => engine.processTranscript("haan save karo")}
          aria-describedby="entry-save-help"
        >
          {isSaving ? <Loader2 size={20} className="animate-spin" aria-hidden="true" />
            : saved ? <CheckCircle2 size={20} aria-hidden="true" />
              : <Save size={20} aria-hidden="true" />}
          {isSaving ? "Saving…" : saved ? "Entry saved" : "Save entry"}
        </Button>
      </div>
      <div className="entry-capture">
        <CaptureFlow engine={engine} />
      </div>
      {isIdle && engine.isLoaded && (
        <aside className="entry-overview" aria-label="Your account overview">
          <div>
            <h2 className="font-display mb-4 text-xl font-bold">Your hisaab / आपका हिसाब</h2>
            <TotalOutstandingCard balances={engine.balances} />
          </div>
          <PayersList balances={engine.balances} />
        </aside>
      )}
    </div>
  );
}
