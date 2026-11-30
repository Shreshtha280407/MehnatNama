"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ListChecks, Mic, Settings as SettingsIcon } from "lucide-react";
import { Nav, type NavItem } from "@/components/ui/nav";
import { Sheet } from "@/components/ui/sheet";
import { SettingsPanel } from "@/components/app/SettingsPanel";
import { useAppEngine } from "@/components/app/AppEngineProvider";
import { useDraftGuard } from "@/hooks/useDraftGuard";
import { BrandMark } from "@/components/landing/BrandMark";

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
  ];

  return (
    <div className="notebook-shell">
      <header className="notebook-header">
        <button
          type="button"
          onClick={() => guardedNavigate("/", DISCARD_CONFIRM)}
          className="notebook-brand font-display"
        >
          <BrandMark />
          <span>MehnatNama<span className="notebook-brand-caption">My notebook / मेरी बही</span></span>
        </button>
        <Nav
          items={items}
          activeHref={pathname}
          activeKey={settingsOpen ? "settings" : undefined}
          onNavigate={(href) => guardedNavigate(href, DISCARD_CONFIRM)}
        />
      </header>
      <main className="notebook-main">
        {children}
      </main>
      <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Settings / सेटिंग्स">
        <SettingsPanel />
      </Sheet>
    </div>
  );
}
