"use client";

import { useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ToastProps {
  message: string;
  onDismiss: () => void;
  variant?: "accent" | "danger";
  durationMs?: number;
}

export function Toast({ message, onDismiss, variant = "accent", durationMs = 4000 }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [onDismiss, durationMs]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "hard-shadow fixed inset-x-4 bottom-20 z-50 flex items-center gap-2 bg-surface px-4 py-3 text-sm font-bold text-ink min-[1200px]:inset-x-auto min-[1200px]:left-64 min-[1200px]:bottom-6 min-[1200px]:w-80",
      )}
    >
      <CheckCircle2
        size={18}
        aria-hidden="true"
        className={variant === "danger" ? "text-danger-text" : "text-accent-text"}
      />
      {message}
    </div>
  );
}
