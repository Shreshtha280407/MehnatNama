"use client";

import { Mic, MicOff, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MicStatus } from "@/hooks/useSpeechRecognition";

interface MicButtonProps {
  status: MicStatus;
  disabled?: boolean;
  onStart: () => void;
  onStop: () => void;
}

export function MicButton({ status, disabled, onStart, onStop }: MicButtonProps) {
  const isListening = status === "listening";

  if (disabled) {
    return (
      <button
        type="button"
        disabled
        aria-label="Microphone uplabdh nahi hai"
        className="flex h-24 w-24 items-center justify-center rounded-full bg-muted text-muted-foreground"
      >
        <MicOff size={36} aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={isListening ? onStop : onStart}
      aria-label={isListening ? "Sunna band karein" : "Bolna shuru karein"}
      aria-pressed={isListening}
      className={cn(
        "flex h-24 w-24 items-center justify-center rounded-full text-primary-foreground transition-transform active:scale-95",
        isListening ? "bg-danger mic-listening" : "bg-primary hover:bg-primary/90",
      )}
    >
      {isListening ? <Square size={32} aria-hidden="true" /> : <Mic size={36} aria-hidden="true" />}
    </button>
  );
}
