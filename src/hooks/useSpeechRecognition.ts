"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { webSpeechRecognitionProvider } from "@/lib/speech/webSpeechProvider";
import type { SpeechCapability, SpeechLanguage } from "@/lib/speech/types";

export type MicStatus = "idle" | "listening" | "processing" | "error";

export interface UseSpeechRecognitionResult {
  capability: SpeechCapability;
  status: MicStatus;
  interimTranscript: string;
  errorMessage: string | null;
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const controllerRef = useRef<ReturnType<typeof webSpeechRecognitionProvider.createController>>(null);

  useEffect(() => {
    // Reads `window`/navigator — must run after mount to avoid an SSR/client
    // markup mismatch (server always sees `{ supported: true }`).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCapability(webSpeechRecognitionProvider.detectSupport());
  }, []);

  useEffect(() => {
    if (!capability.supported) return;
    controllerRef.current = webSpeechRecognitionProvider.createController({
      onStart: () => {
        setStatus("listening");
        setErrorMessage(null);
      },
      onEnd: () => {
        setStatus((current) => (current === "error" ? current : "idle"));
      },
      onError: (message) => {
        setErrorMessage(message);
        setStatus("error");
      },
      onResult: (transcript, isFinal) => {
        if (isFinal) {
          setStatus("processing");
          setInterimTranscript("");
          onFinalTranscript(transcript);
        } else {
          setInterimTranscript(transcript);
        }
      },
    });
    return () => controllerRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capability.supported]);

  const start = useCallback(
    (language: SpeechLanguage) => {
      setInterimTranscript("");
      setErrorMessage(null);
      controllerRef.current?.start(language);
    },
    [],
  );

  const stop = useCallback(() => {
    controllerRef.current?.stop();
  }, []);

  return { capability, status, interimTranscript, errorMessage, start, stop };
}
