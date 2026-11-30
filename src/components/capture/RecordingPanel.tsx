"use client";

import { useState } from "react";
import { AlertTriangle, ChevronDown, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Textarea, Field } from "@/components/ui/field";
import { MicButton } from "@/components/voice/MicButton";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useUiPreferencesContext } from "@/components/app/UiPreferencesProvider";
import type { SpeechLanguage } from "@/lib/speech/types";

const EXAMPLE_PHRASE =
  "Aaj Sharma Garments ke 18 pieces silai kiye, 22 rupaye per piece, 150 rupaye mil gaye.";

interface RecordingPanelProps {
  onTranscript: (text: string) => void;
  initialText?: string;
}

export function RecordingPanel({ onTranscript, initialText = "" }: RecordingPanelProps) {
  const { recognitionLanguage, setRecognitionLanguage } = useUiPreferencesContext();
  const [showTyped, setShowTyped] = useState(Boolean(initialText));
  const [typedText, setTypedText] = useState(initialText);
  const [showExample, setShowExample] = useState(false);
  const { capability, status, interimTranscript, errorCode, elapsedSeconds, start, stop } =
    useSpeechRecognition(onTranscript);
  // A live recording session keeps its language stable — the choice only
  // changes again once this session has fully ended (idle/no-speech/error).
  const languageLocked = status === "opening" || status === "listening" || status === "stopRequested";

  const errorText =
    errorCode === "not-allowed"
      ? "Microphone permission was not given."
      : errorCode === "audio-capture"
        ? "We couldn't find a microphone. Check your device, or type instead."
        : errorCode === "network"
          ? "Voice recognition needs an internet connection. Try again, or type instead."
          : errorCode === "start-failed"
            ? "The microphone was already starting. Wait a moment and try again."
            : errorCode
              ? "Something went wrong with voice recognition. Try again, or type instead."
              : null;

  const statusLine =
    status === "opening"
      ? "Opening microphone… / माइक्रोफ़ोन खुल रहा है…"
      : status === "listening"
        ? "Listening… / सुन रहे हैं…"
        : status === "stopRequested"
          ? "Finishing recording… / खत्म हो रहा है…"
          : status === "processing"
            ? "Checking what you said… / समझ रहे हैं…"
            : status === "no-speech"
              ? "We didn't hear enough to make an entry."
              : capability.supported
                ? "Press start and tell us what you did today."
                : "This browser doesn't support voice input.";

  const handleTypedSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = typedText.trim();
    if (!trimmed) return;
    onTranscript(trimmed);
    setTypedText("");
  };

  const forceTyped = !capability.supported || showTyped;

  return (
    <div className="recording-panel flex flex-col gap-5">
      <div className="text-left">
        <h1 className="font-display text-2xl font-bold">Record your work / अपना काम दर्ज करें</h1>
        <p className="mt-1 text-base text-ink-secondary">
          Tell us what you did and what you were paid.
        </p>
        <p className="mt-2 text-sm text-ink-secondary">
          Speak → check the details → press <strong>Save entry</strong>. Find saved entries in
          <strong> Records</strong>, under the payer’s name. Audio recordings are not saved.
        </p>
      </div>

      {!forceTyped && (
        <div className="recording-voice hard-shadow-lg flex flex-col items-center justify-center gap-5 bg-surface p-6 sm:p-10">
          <div className="flex gap-2" role="radiogroup" aria-label="Voice language / बोलने की भाषा">
            {(["hi-IN", "en-IN"] as const).map((lang) => (
              <Button
                key={lang}
                type="button"
                variant={recognitionLanguage === lang ? "primary" : "surface"}
                size="sm"
                role="radio"
                aria-checked={recognitionLanguage === lang}
                disabled={languageLocked}
                title={languageLocked ? "Finish or discard this entry to change the language." : undefined}
                onClick={() => setRecognitionLanguage(lang as SpeechLanguage)}
              >
                {lang === "hi-IN" ? "हिंदी" : "English"}
              </Button>
            ))}
          </div>

          <MicButton
            status={status}
            elapsedSeconds={elapsedSeconds}
            onStart={() => start(recognitionLanguage)}
            onStop={stop}
          />

          <p className="min-h-6 text-center text-sm font-bold" aria-live="polite">
            {statusLine}
          </p>

          {status === "listening" && (
            <div
              aria-live="polite"
              className="min-h-12 w-full border-[length:var(--border-width)] border-border-color bg-paper px-4 py-3 text-base"
            >
              {interimTranscript || <span className="text-ink-secondary">…</span>}
            </div>
          )}

          {status === "no-speech" && (
            <div className="flex w-full flex-col items-center gap-2">
              <p className="text-sm text-ink-secondary">Try again, or type what happened instead.</p>
              <Button size="sm" variant="surface" onClick={() => start(recognitionLanguage)}>
                Try again
              </Button>
            </div>
          )}

          {status === "error" && (
            <div className="flex w-full flex-col items-center gap-3">
              <Chip variant="danger" icon={<AlertTriangle size={14} aria-hidden="true" />}>
                {errorCode === "not-allowed" ? "Microphone blocked" : "Voice error"}
              </Chip>
              {errorCode === "not-allowed" ? (
                <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-secondary">
                  <li>Open this site&apos;s permissions in your browser.</li>
                  <li>Allow microphone access.</li>
                  <li>Reload the page, or tap &ldquo;Type instead&rdquo; below.</li>
                </ol>
              ) : (
                errorText && <p role="alert" className="text-center text-sm font-bold text-danger-text">{errorText}</p>
              )}
              <Button size="sm" variant="surface" onClick={() => start(recognitionLanguage)}>
                Try again
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col items-center gap-3">
        {capability.supported && (
          <button
            type="button"
            onClick={() => setShowTyped((v) => !v)}
            className="text-base font-bold underline-offset-2 hover:underline"
          >
            {showTyped ? "Use voice instead" : "Type instead"}
          </button>
        )}

        {forceTyped && (
          <form onSubmit={handleTypedSubmit} className="recording-typed-form hard-shadow-lg flex w-full flex-col gap-5 bg-surface p-6 sm:p-8">
            <Field label="Type what happened / जो हुआ वो लिखें" htmlFor="typed-command">
              <Textarea
                id="typed-command"
                value={typedText}
                onChange={(event) => setTypedText(event.target.value)}
                placeholder="e.g. Sharma Garments ke 18 pieces, 22 rupaye per piece"
                rows={6}
              />
            </Field>
            <Button type="submit" size="lg" disabled={!typedText.trim()}>
              Check entry
            </Button>
          </form>
        )}

        <button
          type="button"
          onClick={() => {
            setShowTyped(true);
            setTypedText(EXAMPLE_PHRASE);
          }}
          className="w-fit"
        >
          <Chip variant="info" icon={<Lightbulb size={14} aria-hidden="true" />}>
            Try saying: &ldquo;{EXAMPLE_PHRASE.slice(0, 28)}…&rdquo;
          </Chip>
        </button>

        <details
          className="w-full border-[length:var(--border-width)] border-border-color bg-surface px-4 py-3 text-sm"
          open={showExample}
          onToggle={(event) => setShowExample((event.target as HTMLDetailsElement).open)}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between font-bold">
            What can I say?
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={showExample ? "rotate-180 transition-transform" : "transition-transform"}
            />
          </summary>
          <p className="mt-2 text-ink-secondary">
            Say the payer&apos;s name, how many pieces, the rate per piece, and anything you were
            paid — for example &ldquo;{EXAMPLE_PHRASE}&rdquo;
          </p>
        </details>

        {!capability.supported && (
          <p className="flex items-center gap-2 text-sm font-bold text-warning-text">
            <AlertTriangle size={16} aria-hidden="true" />
            Typing is the primary way to add entries in this browser.
          </p>
        )}
      </div>
    </div>
  );
}
