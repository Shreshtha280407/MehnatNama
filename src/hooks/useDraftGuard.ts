"use client";

import { useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Guards against silently losing a pending (not-yet-saved) draft:
 *  - a full page unload (tab close, reload, typed URL) is covered by the
 *    standard beforeunload prompt.
 *  - in-app navigation away from the capture screen must go through
 *    `guardedNavigate`, which asks for confirmation first instead of just
 *    routing away and abandoning the draft.
 */
export function useDraftGuard(hasDraft: boolean) {
  const router = useRouter();

  useEffect(() => {
    if (!hasDraft) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasDraft]);

  const guardedNavigate = useCallback(
    (href: string, confirmMessage: string) => {
      if (hasDraft && !window.confirm(confirmMessage)) return;
      router.push(href);
    },
    [hasDraft, router],
  );

  return { guardedNavigate };
}
