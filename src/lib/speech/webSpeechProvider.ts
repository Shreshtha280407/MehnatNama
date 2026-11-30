import type {
  SpeechCapability,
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
    return { supported: false, reason: "Server environment has no microphone access." };
  }
  const SpeechRecognitionCtor = getRecognitionConstructor();
  if (!SpeechRecognitionCtor) {
    return {
      supported: false,
      reason:
        "Yeh browser Web Speech API support nahi karta (ya network uplabdh nahi hai). Kripya Chrome istemal karein ya typed input ka upyog karein.",
    };
  }
  return { supported: true };
}

function mapErrorToMessage(error: string): string {
  switch (error) {
    case "no-speech":
      return "Koi awaaz nahi suni gayi. Dobara koshish karein.";
    case "audio-capture":
      return "Microphone nahi mil raha. Device check karein.";
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone ki permission nahi di gayi. Browser settings mein allow karein.";
    case "network":
      return "Network error — Web Speech API ko internet connection chahiye.";
    case "aborted":
      return "Recognition rok diya gaya.";
    default:
      return `Speech recognition error: ${error}`;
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
    callbacks.onError(mapErrorToMessage(event.error));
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
        callbacks.onError("Recognition pehle se chal rahi hai.");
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
