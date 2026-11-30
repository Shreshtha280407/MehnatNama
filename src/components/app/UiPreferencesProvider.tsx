"use client";

import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import { useUiPreferences } from "@/hooks/useUiPreferences";

type UiPreferences = ReturnType<typeof useUiPreferences>;

const UiPreferencesContext = createContext<UiPreferences | null>(null);

export function UiPreferencesProvider({ children }: { children: ReactNode }) {
  const preferences = useUiPreferences();
  return <UiPreferencesContext.Provider value={preferences}>{children}</UiPreferencesContext.Provider>;
}

export function useUiPreferencesContext(): UiPreferences {
  const context = useContext(UiPreferencesContext);
  if (!context) throw new Error("useUiPreferencesContext must be used within UiPreferencesProvider");
  return context;
}
