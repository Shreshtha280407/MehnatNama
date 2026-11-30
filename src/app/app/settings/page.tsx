import { SettingsPanel } from "@/components/app/SettingsPanel";

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold">Settings / सेटिंग्स</h1>
      <SettingsPanel />
    </div>
  );
}
