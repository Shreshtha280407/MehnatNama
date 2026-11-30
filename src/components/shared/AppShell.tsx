"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ListChecks, Mic, Settings as SettingsIcon, Sparkles } from "lucide-react";
import { Nav, type NavItem } from "@/components/ui/nav";
import { Sheet } from "@/components/ui/sheet";
import { SettingsPanel } from "@/components/app/SettingsPanel";
import { useAppEngine } from "@/components/app/AppEngineProvider";
import { useDraftGuard } from "@/hooks/useDraftGuard";

const DISCARD_CONFIRM = "This entry isn't saved yet. Leave without saving it? / यह एंट्री अभी दर्ज नहीं हुई है। छोड़ें?";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { snapshot } = useAppEngine();
  const hasDraft = snapshot.pendingAction !== null;
  const { guardedNavigate } = useDraftGuard(hasDraft);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const items: NavItem[] = [
    { key: "new", href: "/app", label: "New entry", icon: <Mic size={20} aria-hidden="true" /> },
    {
      key: "records",
      href: "/app/records",
      label: "Records",
      icon: <ListChecks size={20} aria-hidden="true" />,
    },
    {
      key: "settings",
      label: "Settings",
      icon: <SettingsIcon size={20} aria-hidden="true" />,
      onClick: () => {
        if (hasDraft && !window.confirm(DISCARD_CONFIRM)) return;
        setSettingsOpen(true);
      },
    },
    { key: "demo", href: "/demo", label: "Demo", icon: <Sparkles size={20} aria-hidden="true" /> },
  ];

  return (
    <div className="flex min-h-full flex-col min-[1200px]:flex-row">
      <Nav items={items} activeHref={pathname} onNavigate={(href) => guardedNavigate(href, DISCARD_CONFIRM)} />
      <div className="flex min-h-full flex-1 flex-col">
        <header className="border-b-[length:var(--border-width)] border-border-color bg-surface px-4 py-3">
          <button
            type="button"
            onClick={() => guardedNavigate("/", DISCARD_CONFIRM)}
            className="font-display text-lg font-bold"
          >
            My notebook / मेरी बही
          </button>
        </header>
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6 pb-24 min-[1200px]:pb-6">
          {children}
        </main>
      </div>
      <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Settings / सेटिंग्स">
        <SettingsPanel />
      </Sheet>
    </div>
  );
}
