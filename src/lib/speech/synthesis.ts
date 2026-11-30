import type { SpeechLanguage } from "./types";

export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speak(text: string, language: SpeechLanguage = "hi-IN"): void {
  if (!canSpeak() || !text) return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language;

  const voices = window.speechSynthesis.getVoices();
  const exactMatch = voices.find((voice) => voice.lang === language);
  const languagePrefix = language.split("-")[0];
  const looseMatch = voices.find((voice) => voice.lang.startsWith(languagePrefix));
  utterance.voice = exactMatch ?? looseMatch ?? null;

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}
