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
  activeKey?: string;
  onNavigate: (href: string) => void;
}

/** Labelled top navigation, wrapping into its own row on smaller screens. */
export function Nav({ items, activeHref, activeKey, onNavigate }: NavProps) {
  return (
    <nav
      aria-label="Main navigation / मुख्य नेविगेशन"
      className="notebook-nav"
    >
      {items.map((item) => {
        const active = activeKey
          ? item.key === activeKey
          : item.href !== undefined && (item.href === activeHref ||
            (item.href !== "/app" && activeHref?.startsWith(`${item.href}/`)));
        return (
          <button
            key={item.key}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => (item.onClick ? item.onClick() : item.href && onNavigate(item.href))}
            className={cn(
              "notebook-nav-button",
              active && "is-active",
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
