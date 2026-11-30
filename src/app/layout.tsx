import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Space_Grotesk, Inter, Noto_Sans_Devanagari } from "next/font/google";
import { UiPreferencesProvider } from "@/components/app/UiPreferencesProvider";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["700"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  variable: "--font-noto-devanagari",
  subsets: ["devanagari"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "MehnatNama — मेहनतनामा",
  description:
    "MehnatNama: India's voice-first personal earnings and payment-record assistant for workers. Har Mehnat Ka Hisaab.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

// ReactNode is a standard React type and is available during a clean CI
// checkout. Next.js's generated LayoutProps type may not exist until
// next typegen / a production build has run.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="hi"
      className={`${spaceGrotesk.variable} ${inter.variable} ${notoSansDevanagari.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-paper text-ink">
        <UiPreferencesProvider>{children}</UiPreferencesProvider>
      </body>
    </html>
  );
}
