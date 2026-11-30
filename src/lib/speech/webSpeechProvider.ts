import type {
  SpeechCapability,
  SpeechErrorCode,
  SpeechRecognitionCallbacks,
  SpeechRecognitionController,
  SpeechRecognitionProvider,
} from "./types";

function getRecognitionConstructor(): typeof window.SpeechRecognition | undefined {
  if (typeof window === "undefined") return undefined;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition;
}

export function detectSpeechRecognitionSupport(): SpeechCapability {
  if (typeof window === "undefined") {
    return { supported: false, reason: "unsupported" };
  }
  const SpeechRecognitionCtor = getRecognitionConstructor();
  if (!SpeechRecognitionCtor) {
    return { supported: false, reason: "unsupported" };
  }
  return { supported: true };
}

function mapErrorToCode(error: string): SpeechErrorCode {
  switch (error) {
    case "no-speech":
      return "no-speech";
    case "audio-capture":
      return "audio-capture";
    case "not-allowed":
    case "service-not-allowed":
      return "not-allowed";
    case "network":
      return "network";
    case "aborted":
      return "aborted";
    default:
      return "unknown";
  }
}

function createController(
  callbacks: SpeechRecognitionCallbacks,
): SpeechRecognitionController | null {
  const SpeechRecognitionCtor = getRecognitionConstructor();
  if (!SpeechRecognitionCtor) return null;

  const recognition = new SpeechRecognitionCtor();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalResultProcessed = false;

  recognition.onresult = (event: SpeechRecognitionEvent) => {
    let interimText = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const transcript = result[0]?.transcript ?? "";
      if (result.isFinal) {
        if (!finalResultProcessed) {
          finalResultProcessed = true;
          callbacks.onResult(transcript.trim(), true);
        }
      } else {
        interimText += transcript;
      }
    }
    if (!finalResultProcessed && interimText) {
      callbacks.onResult(interimText.trim(), false);
    }
  };

  recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
    callbacks.onError(mapErrorToCode(event.error));
  };

  recognition.onstart = () => callbacks.onStart();
  recognition.onend = () => callbacks.onEnd();

  return {
    start(language) {
      finalResultProcessed = false;
      recognition.lang = language;
      try {
        recognition.start();
      } catch {
        callbacks.onError("start-failed");
      }
    },
    stop() {
      recognition.stop();
    },
    abort() {
      recognition.abort();
    },
  };
}

export const webSpeechRecognitionProvider: SpeechRecognitionProvider = {
  id: "web-speech-api",
  requiresApiKey: false,
  detectSupport: detectSpeechRecognitionSupport,
  createController,
};
