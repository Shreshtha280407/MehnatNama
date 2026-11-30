"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  onResetDemoData: () => void;
  speakResponses: boolean;
  onToggleSpeak: (value: boolean) => void;
}

export function Header({ onResetDemoData, speakResponses, onToggleSpeak }: HeaderProps) {
  const [confirming, setConfirming] = useState(false);

  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            MehnatNama <span className="font-normal text-foreground">मेहनतनामा</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Har Mehnat Ka Hisaab · Every Effort Counts. Every Rupee Matters.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={speakResponses}
              onChange={(event) => onToggleSpeak(event.target.checked)}
              className="h-5 w-5 accent-primary"
            />
            Bolkar jawab dein
          </label>
          {confirming ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-danger">Pakka reset karein?</span>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  onResetDemoData();
                  setConfirming(false);
                }}
              >
                Haan
              </Button>
              <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>
                Nahi
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
              <RotateCcw size={16} aria-hidden="true" /> Reset Demo Data
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
