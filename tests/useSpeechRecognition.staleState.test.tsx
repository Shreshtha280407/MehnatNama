import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useConversationEngine } from "@/hooks/useConversationEngine";
import { getDB } from "@/lib/storage/db";
import { resetAllData } from "@/lib/storage/repository";

/**
 * A minimal stand-in for the browser's SpeechRecognition constructor. It
 * mimics only what src/lib/speech/webSpeechProvider.ts touches: settable
 * on* handler properties, start/stop/abort, and a way for the test to fire
 * a final recognition result the same shape the real API would deliver.
 */
class FakeSpeechRecognition {
  static instances: FakeSpeechRecognition[] = [];
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  lang = "";
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;

  constructor() {
    FakeSpeechRecognition.instances.push(this);
  }

  start() {
    this.onstart?.();
  }

  stop() {
    this.onend?.();
  }

  abort() {}

  /** Simulates the browser delivering one final recognition result. */
  emitFinal(transcript: string) {
    const result = { 0: { transcript }, isFinal: true, length: 1 };
    this.onresult?.({ resultIndex: 0, results: [result] });
  }
}

function useVoiceWorkflow() {
  const engine = useConversationEngine({ speakResponses: false });
  const speech = useSpeechRecognition(engine.processTranscript);
  return { engine, speech };
}

describe("B1 regression: voice results always reach the latest conversation state", () => {
  beforeEach(async () => {
    FakeSpeechRecognition.instances = [];
    (window as unknown as { SpeechRecognition: typeof FakeSpeechRecognition }).SpeechRecognition =
      FakeSpeechRecognition;
    await resetAllData(getDB());
  });

  afterEach(() => {
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  });

  it("uses fresh state across create -> correct -> confirm -> query, all via simulated voice", async () => {
    const { result } = renderHook(() => useVoiceWorkflow());

    await waitFor(() => expect(result.current.speech.capability.supported).toBe(true));
    expect(FakeSpeechRecognition.instances).toHaveLength(1);
    const recognition = FakeSpeechRecognition.instances[0];

    // 1. Voice creates a pending entry.
    act(() => {
      result.current.speech.start("hi-IN");
      recognition.emitFinal(
        "Aaj Sharma Garments ke 18 pieces silai kiye, 22 rupaye per piece, 150 rupaye mil gaye.",
      );
    });
    await waitFor(() => expect(result.current.engine.snapshot.state).toBe("AWAITING_CONFIRMATION"));
    expect(result.current.engine.snapshot.assistantMessage).toContain("₹396");
    expect(result.current.engine.snapshot.assistantMessage).toContain("₹246");

    // 2. Voice corrects its quantity. If the recognition controller's result
    // handler were bound to a stale closure, this would be interpreted
    // against the ORIGINAL (now-replaced) pendingAction/snapshot rather than
    // the one just created above.
    act(() => {
      result.current.speech.start("hi-IN");
      recognition.emitFinal("18 nahi, 16 pieces the.");
    });
    await waitFor(() => expect(result.current.engine.snapshot.assistantMessage).toContain("₹352"));
    expect(result.current.engine.snapshot.assistantMessage).toContain("₹202");
    expect(result.current.engine.snapshot.pendingAction?.proposedFields.payerName).toBe(
      "Sharma Garments",
    );
    expect(result.current.engine.snapshot.pendingAction?.proposedFields.ratePaise).toBe(2200);

    // 3. Voice confirms the entry — persists via the real Dexie-backed hook.
    act(() => {
      result.current.speech.start("hi-IN");
      recognition.emitFinal("Haan, save karo.");
    });
    await waitFor(() => expect(result.current.engine.snapshot.state).toBe("SUCCESS"));
    expect(result.current.engine.workEntries).toHaveLength(1);
    expect(result.current.engine.workEntries[0].quantity).toBe(16);

    // 4. Voice queries its saved balance. A stale closure would still be
    // operating on the empty payers/workEntries arrays captured at mount,
    // so it would wrongly report "no saved record" instead of ₹202.
    act(() => {
      result.current.speech.start("hi-IN");
      recognition.emitFinal("Sharma Garments se kitna baaki hai?");
    });
    await waitFor(() => expect(result.current.engine.snapshot.queryAnswer).toContain("₹202"));
  });
});
