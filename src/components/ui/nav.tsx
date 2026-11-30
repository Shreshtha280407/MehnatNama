"use client";

import { cn } from "@/lib/utils";

export interface NavItem {
  key: string;
  href?: string;
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
}

interface NavProps {
  items: NavItem[];
  activeHref?: string;
  onNavigate: (href: string) => void;
}

/**
 * Below 1200px: a fixed bottom bar (thumb reach, safe-area padding so it
 * never sits under a phone's home indicator). At 1200px and above: a
 * static left sidebar. Same items, same order, either layout.
 */
export function Nav({ items, activeHref, onNavigate }: NavProps) {
  return (
    <nav
      aria-label="Main navigation / मुख्य नेविगेशन"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t-[length:var(--border-width)] border-border-color bg-surface pb-[env(safe-area-inset-bottom)] min-[1200px]:static min-[1200px]:inset-auto min-[1200px]:h-full min-[1200px]:w-56 min-[1200px]:flex-col min-[1200px]:border-r-[length:var(--border-width)] min-[1200px]:border-t-0 min-[1200px]:pb-0 min-[1200px]:pt-4"
    >
      {items.map((item) => {
        const active = item.href !== undefined && item.href === activeHref;
        return (
          <button
            key={item.key}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => (item.onClick ? item.onClick() : item.href && onNavigate(item.href))}
            className={cn(
              "flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-bold uppercase tracking-wide min-[1200px]:h-14 min-[1200px]:flex-none min-[1200px]:flex-row min-[1200px]:justify-start min-[1200px]:gap-3 min-[1200px]:px-5 min-[1200px]:text-sm",
              active ? "bg-primary text-chip-ink" : "text-ink hover:bg-paper",
            )}
          >
            {item.icon}
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
