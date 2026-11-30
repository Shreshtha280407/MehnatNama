export type SpeechLanguage = "hi-IN" | "en-IN";

export interface SpeechCapability {
  supported: boolean;
  reason?: string;
}

export interface SpeechRecognitionCallbacks {
  onResult(transcript: string, isFinal: boolean): void;
  onError(message: string): void;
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
