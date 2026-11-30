"use client";

import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import { useConversationEngine } from "@/hooks/useConversationEngine";
import { useSpeakResponses } from "@/hooks/useSpeakResponses";

type AppEngine = ReturnType<typeof useConversationEngine> & {
  speakResponses: boolean;
  setSpeakResponses: (value: boolean) => void;
};

const AppEngineContext = createContext<AppEngine | null>(null);

/**
 * One shared useConversationEngine instance, bound to the real worker
 * ledger (the default IndexedDB database), for every screen under /app.
 * Every page reads and writes through this single instance instead of each
 * creating its own — so an entry saved on the capture screen is
 * immediately visible on Records/Settings without a second, possibly
 * stale, copy of the conversation snapshot.
 */
export function AppEngineProvider({ children }: { children: ReactNode }) {
  const { speakResponses, setSpeakResponses } = useSpeakResponses();
  const engine = useConversationEngine({ speakResponses });

  return (
    <AppEngineContext.Provider value={{ ...engine, speakResponses, setSpeakResponses }}>
      {children}
    </AppEngineContext.Provider>
  );
}

export function useAppEngine(): AppEngine {
  const context = useContext(AppEngineContext);
  if (!context) throw new Error("useAppEngine must be used within an AppEngineProvider");
  return context;
}
