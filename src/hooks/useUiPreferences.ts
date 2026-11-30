"use client";

import { useCallback, useEffect, useState } from "react";

export type ThemePreference = "system" | "light" | "dark";
export type TextSizePreference = "normal" | "large";

const KEYS = {
  theme: "mehnatnama:theme",
  textSize: "mehnatnama:text-size",
  reducedMotion: "mehnatnama:reduced-motion",
  recognitionLanguage: "mehnatnama:recognition-language",
} as const;

function readStored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  if (typeof window === "undefined") return fallback;
  const value = window.localStorage.getItem(key);
  return (allowed as readonly string[]).includes(value ?? "") ? (value as T) : fallback;
}

/**
 * Presentation-only preferences (theme, text size, a forced reduced-motion
 * override, and the default voice-recognition language), persisted to
 * localStorage — independent of any financial data in IndexedDB.
 */
export function useUiPreferences() {
  // Defaults to an explicit light theme — not "system" — so the app reads
  // light even when the device's OS is set to dark, until the worker
  // deliberately switches it in Settings.
  const [theme, setThemeState] = useState<ThemePreference>("light");
  const [textSize, setTextSizeState] = useState<TextSizePreference>("normal");
  const [reducedMotion, setReducedMotionState] = useState(false);
  const [recognitionLanguage, setRecognitionLanguageState] = useState<"hi-IN" | "en-IN">("hi-IN");

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setThemeState(readStored<ThemePreference>(KEYS.theme, ["system", "light", "dark"], "light"));
    setTextSizeState(readStored<TextSizePreference>(KEYS.textSize, ["normal", "large"], "normal"));
    setReducedMotionState(window.localStorage.getItem(KEYS.reducedMotion) === "true");
    setRecognitionLanguageState(
      readStored<"hi-IN" | "en-IN">(KEYS.recognitionLanguage, ["hi-IN", "en-IN"], "hi-IN"),
    );
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (textSize === "large") root.setAttribute("data-text-size", "large");
    else root.removeAttribute("data-text-size");
  }, [textSize]);

  useEffect(() => {
    const root = document.documentElement;
    if (reducedMotion) root.setAttribute("data-reduced-motion", "true");
    else root.removeAttribute("data-reduced-motion");
  }, [reducedMotion]);

  const setTheme = useCallback((value: ThemePreference) => {
    setThemeState(value);
    window.localStorage.setItem(KEYS.theme, value);
  }, []);

  const setTextSize = useCallback((value: TextSizePreference) => {
    setTextSizeState(value);
    window.localStorage.setItem(KEYS.textSize, value);
  }, []);

  const setReducedMotion = useCallback((value: boolean) => {
    setReducedMotionState(value);
    window.localStorage.setItem(KEYS.reducedMotion, value ? "true" : "false");
  }, []);

  const setRecognitionLanguage = useCallback((value: "hi-IN" | "en-IN") => {
    setRecognitionLanguageState(value);
    window.localStorage.setItem(KEYS.recognitionLanguage, value);
  }, []);

  return {
    theme,
    setTheme,
    textSize,
    setTextSize,
    reducedMotion,
    setReducedMotion,
    recognitionLanguage,
    setRecognitionLanguage,
  };
}
