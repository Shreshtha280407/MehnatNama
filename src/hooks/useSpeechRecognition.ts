"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { webSpeechRecognitionProvider } from "@/lib/speech/webSpeechProvider";
import type { SpeechCapability, SpeechErrorCode, SpeechLanguage } from "@/lib/speech/types";

export type MicStatus =
  | "idle"
  | "opening"
  | "listening"
  | "stopRequested"
  | "processing"
  | "no-speech"
  | "error";

export interface UseSpeechRecognitionResult {
  capability: SpeechCapability;
  status: MicStatus;
  interimTranscript: string;
  /** Null unless status is "error" — a code the UI localizes, not a sentence. */
  errorCode: SpeechErrorCode | null;
  /** Seconds since the browser actually started listening (0 before/after). */
  elapsedSeconds: number;
  start: (language: SpeechLanguage) => void;
  stop: () => void;
}

export function useSpeechRecognition(
  onFinalTranscript: (text: string) => void,
): UseSpeechRecognitionResult {
  // Capability detection reads `window`, which is unavailable during SSR.
  // Default to "supported" so the server-rendered markup matches the first
  // client render, then correct it after mount (standard browser-feature
  // detection pattern — this never changes server-rendered text/DOM shape).
  const [capability, setCapability] = useState<SpeechCapability>({ supported: true });
  const [status, setStatus] = useState<MicStatus>("idle");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [errorCode, setErrorCode] = useState<SpeechErrorCode | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const controllerRef = useRef<ReturnType<typeof webSpeechRecognitionProvider.createController>>(null);
  // Tracks whether the current session has delivered a final result, so
  // onEnd can tell "stopped after a real result" apart from "ended with
  // nothing heard" (early end / silence / an interrupted session).
  const receivedFinalRef = useRef(false);
  const elapsedIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // The recognition controller is created once (see the effect below) and
  // its internal onresult/onerror handlers are bound at that moment. If they
  // called `onFinalTranscript` directly, every voice result would run
  // against whatever conversation state existed when the controller was
  // first constructed — not the latest state. Routing every call through a
  // ref that is reassigned on every render (a plain mutation, not a state
  // update, so it never triggers a re-render itself) guarantees each final
  // transcript always reaches the current callback without needing to
  // recreate — and therefore restart — the underlying SpeechRecognition
  // instance.
  const onFinalTranscriptRef = useRef(onFinalTranscript);
  useEffect(() => {
    onFinalTranscriptRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  useEffect(() => {
    // Reads `window`/navigator — must run after mount to avoid an SSR/client
    // markup mismatch (server always sees `{ supported: true }`).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCapability(webSpeechRecognitionProvider.detectSupport());
  }, []);

  const stopElapsedTimer = useCallback(() => {
    if (elapsedIntervalRef.current !== null) {
      clearInterval(elapsedIntervalRef.current);
      elapsedIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!capability.supported) return;
    controllerRef.current = webSpeechRecognitionProvider.createController({
      onStart: () => {
        setStatus("listening");
        setErrorCode(null);
        setElapsedSeconds(0);
        stopElapsedTimer();
        elapsedIntervalRef.current = setInterval(() => {
          setElapsedSeconds((seconds) => seconds + 1);
        }, 1000);
      },
      onEnd: () => {
        stopElapsedTimer();
        setStatus((current) => {
          if (current === "error") return current;
          if (receivedFinalRef.current) return "idle";
          if (current === "listening" || current === "stopRequested") return "no-speech";
          return "idle";
        });
      },
      onError: (code) => {
        stopElapsedTimer();
        // "aborted" is the normal result of our own stop()/unmount cleanup —
        // never surfaced as a failure. The browser's own "no-speech" error
        // (some engines raise this as an error event rather than a clean
        // end-with-nothing-heard) gets the same gentle retry treatment as
        // our own no-speech detection, not a scary error state.
        if (code === "aborted") {
          setStatus("idle");
          return;
        }
        if (code === "no-speech") {
          setStatus("no-speech");
          return;
        }
        setErrorCode(code);
        setStatus("error");
      },
      onResult: (transcript, isFinal) => {
        if (isFinal) {
          receivedFinalRef.current = true;
          setStatus("processing");
          setInterimTranscript("");
          onFinalTranscriptRef.current(transcript);
        } else {
          setInterimTranscript(transcript);
        }
      },
    });
    return () => {
      stopElapsedTimer();
      controllerRef.current?.abort();
    };
  }, [capability.supported, stopElapsedTimer]);

  const start = useCallback(
    (language: SpeechLanguage) => {
      receivedFinalRef.current = false;
      setInterimTranscript("");
      setErrorCode(null);
      setStatus("opening");
      controllerRef.current?.start(language);
    },
    [],
  );

  const stop = useCallback(() => {
    setStatus((current) => (current === "listening" ? "stopRequested" : current));
    controllerRef.current?.stop();
  }, []);

  return { capability, status, interimTranscript, errorCode, elapsedSeconds, start, stop };
}
