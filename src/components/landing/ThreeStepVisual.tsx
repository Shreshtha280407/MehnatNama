"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, ListChecks, Save } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    icon: Mic,
    title: "Speak / बोलें",
    body: "Say what you did, in Hindi, English or Hinglish — or type it instead.",
    rotate: "-rotate-2",
  },
  {
    icon: ListChecks,
    title: "Check / जाँचें",
    body: "See exactly what was understood. Nothing is saved yet.",
    rotate: "rotate-0",
  },
  {
    icon: Save,
    title: "Save / दर्ज करें",
    body: "Confirm once. Your entry, and what's still due, is saved on this device.",
    rotate: "rotate-2",
  },
];

/**
 * The "3D" effect in this neubrutalist design is a stack of flat cards —
 * hard shadows and a slight rotation, not a rendered scene. At rest the
 * cards sit fanned out; a one-time scroll-triggered reveal just adds the
 * "is-visible" class (see .reveal in globals.css), so the content is fully
 * present and readable even if JavaScript never runs. Reduced motion shows
 * the same fanned-out layout immediately, with no animation at all.
 */
export function ThreeStepVisual() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(node);
    // Safety net: IntersectionObserver fires asynchronously (never
    // synchronously on observe()), so content must never depend on it
    // alone — if it hasn't fired shortly after mount for any reason, show
    // the steps anyway rather than leaving them permanently invisible.
    const fallback = setTimeout(() => setVisible(true), 800);
    return () => {
      observer.disconnect();
      clearTimeout(fallback);
    };
  }, []);

  return (
    <section id="how-it-works" ref={containerRef} className="mx-auto w-full max-w-5xl px-4 py-14">
      <h2 className="font-display mb-8 text-2xl font-bold sm:text-3xl">How it works</h2>
      <div className="grid gap-8 sm:grid-cols-3 sm:gap-6">
        {STEPS.map((step, index) => (
          <div
            key={step.title}
            className={cn(
              "reveal hard-shadow-lg flex flex-col gap-3 bg-surface p-6 sm:transform",
              visible && "is-visible",
              visible && step.rotate,
            )}
            style={{ transitionDelay: `${index * 120}ms` }}
          >
            <span className="flex h-12 w-12 items-center justify-center bg-primary text-chip-ink hard-shadow">
              <step.icon size={22} aria-hidden="true" />
            </span>
            <h3 className="font-display text-xl font-bold">
              {index + 1}. {step.title}
            </h3>
            <p className="text-base text-ink-secondary">{step.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
