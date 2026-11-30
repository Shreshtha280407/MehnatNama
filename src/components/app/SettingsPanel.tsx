"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useAppEngine } from "@/components/app/AppEngineProvider";
import { useUiPreferencesContext } from "@/components/app/UiPreferencesProvider";
import { cn } from "@/lib/utils";

function ToggleRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-bold text-ink">{label}</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-11 rounded-[var(--radius)] border-[length:var(--border-width)] border-border-color px-4 text-sm font-bold",
              value === option.value ? "bg-primary text-chip-ink" : "bg-surface text-ink",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SettingsPanel() {
  const { wipeAllData } = useAppEngine();
  const { theme, setTheme, textSize, setTextSize, reducedMotion, setReducedMotion, recognitionLanguage, setRecognitionLanguage } =
    useUiPreferencesContext();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleted, setDeleted] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <Chip variant="info" icon={<span aria-hidden="true">●</span>}>
        Real data — mehnatnama
      </Chip>

      <ToggleRow
        label="Text size / टेक्स्ट साइज़"
        value={textSize}
        onChange={(v) => setTextSize(v as "normal" | "large")}
        options={[
          { value: "normal", label: "Normal" },
          { value: "large", label: "Large" },
        ]}
      />

      <ToggleRow
        label="Theme / थीम"
        value={theme}
        onChange={(v) => setTheme(v as "system" | "light" | "dark")}
        options={[
          { value: "system", label: "Auto" },
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
        ]}
      />

      <label className="flex items-center gap-3 text-sm font-bold text-ink">
        <input
          type="checkbox"
          checked={reducedMotion}
          onChange={(event) => setReducedMotion(event.target.checked)}
          className="h-6 w-6 accent-primary"
        />
        Reduce motion / मोशन कम करें
      </label>

      <ToggleRow
        label="Voice language / बोलने की भाषा"
        value={recognitionLanguage}
        onChange={(v) => setRecognitionLanguage(v as "hi-IN" | "en-IN")}
        options={[
          { value: "hi-IN", label: "हिंदी" },
          { value: "en-IN", label: "English" },
        ]}
      />

      <div className="flex flex-col gap-3 border-t-[length:var(--border-width)] border-border-color pt-5">
        <p className="font-display text-lg font-bold">Data / डेटा</p>
        <p className="text-sm text-ink-secondary">
          Entries are saved only in this browser, on this device. There is no account and no cloud
          backup.
        </p>
        {deleted && <Chip variant="accent">Everything was deleted / सब डिलीट हो गया</Chip>}
        {confirmingDelete ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-bold text-danger-text">
              Are you sure? Every saved work, payment and advance record will be permanently
              deleted. / पक्का? सारे रिकॉर्ड हमेशा के लिए डिलीट हो जाएंगे।
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="danger"
                onClick={async () => {
                  await wipeAllData();
                  setConfirmingDelete(false);
                  setDeleted(true);
                }}
              >
                Yes, delete everything
              </Button>
              <Button variant="ghost" onClick={() => setConfirmingDelete(false)}>
                No, keep my records
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="surface" className="self-start" onClick={() => setConfirmingDelete(true)}>
            <Trash2 size={16} aria-hidden="true" /> Delete my data
          </Button>
        )}
      </div>
    </div>
  );
}
