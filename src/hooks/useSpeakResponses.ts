"use client";

import { useCallback, useEffect, useState } from "react";

const SPEAK_RESPONSES_STORAGE_KEY = "mehnatnama:speak-responses";

/**
 * Whether spoken replies are enabled, persisted in localStorage independent
 * of any financial data in IndexedDB — this is a presentation preference,
 * not a ledger record.
 */
export function useSpeakResponses() {
  const [speakResponses, setSpeakResponsesState] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSpeakResponsesState(window.localStorage.getItem(SPEAK_RESPONSES_STORAGE_KEY) === "true");
  }, []);

  const setSpeakResponses = useCallback((value: boolean) => {
    setSpeakResponsesState(value);
    window.localStorage.setItem(SPEAK_RESPONSES_STORAGE_KEY, value ? "true" : "false");
  }, []);

  return { speakResponses, setSpeakResponses };
}
