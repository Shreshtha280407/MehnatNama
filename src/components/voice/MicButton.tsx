"use client";

import { Loader2, Mic, MicOff, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MicStatus } from "@/hooks/useSpeechRecognition";

interface MicButtonProps {
  status: MicStatus;
  disabled?: boolean;
  elapsedSeconds: number;
  onStart: () => void;
  onStop: () => void;
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** The giant mic button — the single biggest control on the capture screen. */
export function MicButton({ status, disabled, elapsedSeconds, onStart, onStop }: MicButtonProps) {
  const isListening = status === "listening" || status === "stopRequested";

  if (disabled) {
    return (
      <button
        type="button"
        disabled
        aria-label="Microphone unavailable"
        className="hard-shadow flex h-24 w-full max-w-xs flex-col items-center justify-center gap-1 bg-paper px-6 text-base font-bold text-ink-secondary"
      >
        <MicOff size={32} aria-hidden="true" />
        Start recording
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={isListening ? onStop : onStart}
      disabled={status === "opening" || status === "processing"}
      aria-label={isListening ? "Stop recording" : "Start recording"}
      aria-pressed={isListening}
      className={cn(
        "press flex h-24 w-full max-w-xs flex-col items-center justify-center gap-1 text-lg font-bold text-chip-ink disabled:opacity-80",
        isListening ? "bg-danger mic-listening" : "bg-primary",
      )}
    >
      {status === "opening" || status === "processing" || status === "stopRequested" ? (
        <Loader2 size={32} className="animate-spin" aria-hidden="true" />
      ) : isListening ? (
        <Square size={32} aria-hidden="true" />
      ) : (
        <Mic size={32} aria-hidden="true" />
      )}
      <span>
        {isListening ? "Stop recording" : "Start recording"}
        {status === "listening" ? ` · ${formatElapsed(elapsedSeconds)}` : ""}
      </span>
    </button>
  );
}
