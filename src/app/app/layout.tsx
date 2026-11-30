import type { ReactNode } from "react";
import { AppEngineProvider } from "@/components/app/AppEngineProvider";
import { AppShell } from "@/components/shared/AppShell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppEngineProvider>
      <AppShell>{children}</AppShell>
    </AppEngineProvider>
  );
}
