export type SpeechLanguage = "hi-IN" | "en-IN";

/**
 * Codes, not pre-formatted sentences — the display locale decides the
 * wording at the UI boundary instead of the browser-adapter layer baking in
 * a fixed Hinglish string.
 */
export type SpeechUnsupportedReason = "unsupported";

export type SpeechErrorCode =
  | "no-speech"
  | "audio-capture"
  | "not-allowed"
  | "network"
  | "aborted"
  | "start-failed"
  | "unknown";

export interface SpeechCapability {
  supported: boolean;
  reason?: SpeechUnsupportedReason;
}

export interface SpeechRecognitionCallbacks {
  onResult(transcript: string, isFinal: boolean): void;
  onError(code: SpeechErrorCode): void;
  onStart(): void;
  onEnd(): void;
}

export interface SpeechRecognitionController {
  start(language: SpeechLanguage): void;
  stop(): void;
  abort(): void;
}

/**
 * Interface for any speech-to-text provider. The built-in implementation
 * runs entirely in the browser (Web Speech API, no key required). A
 * server-side Groq Whisper provider can implement this same interface later.
 */
export interface SpeechRecognitionProvider {
  readonly id: string;
  readonly requiresApiKey: boolean;
  detectSupport(): SpeechCapability;
  createController(callbacks: SpeechRecognitionCallbacks): SpeechRecognitionController | null;
}
