"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  onDeleteAllRecords: () => void;
  speakResponses: boolean;
  onToggleSpeak: (value: boolean) => void;
}

export function Header({ onDeleteAllRecords, speakResponses, onToggleSpeak }: HeaderProps) {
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
              <span className="text-sm font-medium text-danger">
                Pakka? Saare saved kaam, payment aur advance records hamesha ke liye delete ho jayenge.
              </span>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  onDeleteAllRecords();
                  setConfirming(false);
                }}
              >
                Haan, Delete Karein
              </Button>
              <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>
                Nahi
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
              <Trash2 size={16} aria-hidden="true" /> Delete All My Records
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
