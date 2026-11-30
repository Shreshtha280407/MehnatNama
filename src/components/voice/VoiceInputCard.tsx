"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MicButton } from "./MicButton";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import type { SpeechLanguage } from "@/lib/speech/types";

interface VoiceInputCardProps {
  onTranscript: (text: string) => void;
}

export function VoiceInputCard({ onTranscript }: VoiceInputCardProps) {
  const [language, setLanguage] = useState<SpeechLanguage>("hi-IN");
  const [typedText, setTypedText] = useState("");
  const { capability, status, interimTranscript, errorMessage, start, stop } =
    useSpeechRecognition(onTranscript);

  const handleTypedSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = typedText.trim();
    if (!trimmed) return;
    onTranscript(trimmed);
    setTypedText("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bolkar Bataiye</CardTitle>
        <div className="flex gap-2" role="radiogroup" aria-label="Bhasha chuniye">
          {(["hi-IN", "en-IN"] as const).map((lang) => (
            <Button
              key={lang}
              type="button"
              variant={language === lang ? "primary" : "outline"}
              size="sm"
              role="radio"
              aria-checked={language === lang}
              onClick={() => setLanguage(lang)}
            >
              {lang === "hi-IN" ? "हिंदी" : "English"}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!capability.supported && (
          <Badge variant="warning" className="whitespace-normal text-left">
            {capability.reason}
          </Badge>
        )}

        <div className="flex flex-col items-center gap-3">
          <MicButton
            status={status}
            disabled={!capability.supported}
            onStart={() => start(language)}
            onStop={stop}
          />
          <p className="text-sm font-medium text-muted-foreground" aria-live="polite">
            {status === "listening" && "Sun rahi hoon... bolte rahiye"}
            {status === "processing" && (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Samajh rahi hoon...
              </span>
            )}
            {status === "idle" && capability.supported && "Mic dabayein aur bolna shuru karein"}
            {status === "error" && "Error — dobara koshish karein ya type karein"}
          </p>
        </div>

        <div
          aria-live="polite"
          className="min-h-12 rounded-xl border border-dashed border-border bg-muted px-4 py-3 text-base"
        >
          {interimTranscript || (
            <span className="text-muted-foreground">Transcript yahaan dikhega...</span>
          )}
        </div>

        {errorMessage && (
          <p role="alert" className="text-sm font-medium text-danger">
            {errorMessage}
          </p>
        )}

        <form onSubmit={handleTypedSubmit} className="flex flex-col gap-2">
          <label htmlFor="typed-command" className="text-sm font-medium text-muted-foreground">
            Ya type karke bataiye (mic kaam na kare to):
          </label>
          <div className="flex gap-2">
            <input
              id="typed-command"
              type="text"
              value={typedText}
              onChange={(event) => setTypedText(event.target.value)}
              placeholder="e.g. Aaj Sharma Garments ke 18 pieces silai kiye, 22 rupaye per piece"
              className="h-12 flex-1 rounded-xl border border-border bg-card px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <Button type="submit">Bhejein</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
