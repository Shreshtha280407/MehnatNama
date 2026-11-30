"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { Tiro_Devanagari_Hindi } from "next/font/google";
import { ChevronDown } from "lucide-react";
import { useUiPreferencesContext } from "@/components/app/UiPreferencesProvider";
import { buttonVariants } from "@/components/ui/button";
import { Money } from "@/components/ui/money";

const hindi = Tiro_Devanagari_Hindi({
  variable: "--font-hindi-display",
  subsets: ["devanagari"],
  weight: "400",
  display: "swap",
});

const clamp = (n: number) => Math.max(0, Math.min(1, n));
function smooth(from: number, to: number, value: number) {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

type WordLayout = {
  word: string;
  size: number;
  x: number;
  y: number;
  originX: number;
  originY: number;
};

/** Find a point inside the ink so the final zoom opens through a letter. */
function measureWord(word: string, width: number, height: number, family: string): WordLayout {
  const probe = document.createElement("canvas");
  const ctx = probe.getContext("2d", { willReadFrequently: true })!;
  ctx.font = `400 100px ${family}`;
  const metrics = ctx.measureText(word);
  const ascent = (metrics.actualBoundingBoxAscent || 75) / 100;
  const descent = (metrics.actualBoundingBoxDescent || 15) / 100;
  const narrow = width <= 760;
  const size = Math.min((width * 0.82 * 100) / metrics.width, (height * (narrow ? 0.3 : 0.43)) / (ascent + descent));
  const x = (width - (metrics.width * size) / 100) / 2;
  const centerY = height * (narrow ? 0.24 : 0.34);
  const y = centerY + ((ascent - descent) * size) / 2;

  // A small offscreen raster keeps this search cheap, even on phones.
  const ratio = 0.2;
  probe.width = Math.ceil(width * ratio);
  probe.height = Math.ceil(height * ratio);
  ctx.scale(ratio, ratio);
  ctx.font = `400 ${size}px ${family}`;
  ctx.fillText(word, x, y);
  const pixels = ctx.getImageData(0, 0, probe.width, probe.height).data;
  const alpha = (px: number, py: number) =>
    px < 0 || py < 0 || px >= probe.width || py >= probe.height
      ? 0
      : pixels[(py * probe.width + px) * 4 + 3];
  const radius = Math.max(1, Math.round(size * ratio * 0.018));
  let best = Infinity;
  let originX = width / 2;
  let originY = centerY;
  for (let py = radius; py < probe.height - radius; py += 1) {
    for (let px = radius; px < probe.width - radius; px += 1) {
      if (
        alpha(px, py) < 250 || alpha(px - radius, py) < 250 ||
        alpha(px + radius, py) < 250 || alpha(px, py - radius) < 250 ||
        alpha(px, py + radius) < 250
      ) continue;
      const distance = (px - width * ratio * 0.5) ** 2 + (py - centerY * ratio) ** 2;
      if (distance < best) {
        best = distance;
        originX = px / ratio;
        originY = py / ratio;
      }
    }
  }
  return { word, size, x, y, originX, originY };
}

export function Hero() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const sample = useRef<HTMLDivElement>(null);
  const sceneCopy = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLDivElement>(null);
  const scrollHint = useRef<HTMLAnchorElement>(null);
  const { reducedMotion } = useUiPreferencesContext();

  useEffect(() => {
    const root = section.current;
    const viewport = stage.current;
    const paper = canvas.current;
    const ctx = paper?.getContext("2d");
    if (!root || !viewport || !paper || !ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    let fontsLoaded = false;
    let frame = 0;
    let words: WordLayout[] = [];
    let width = 0;
    let height = 0;
    let dpr = 1;
    let family = "serif";
    let paperColor = "#fff6e5";
    let inkColor = "#1a1714";
    let pattern: CanvasPattern | null = null;

    const draw = () => {
      frame = 0;
      const still = motion.matches || reducedMotion;
      root.dataset.motion = still ? "still" : "scroll";
      if (still) {
        if (copy.current) copy.current.inert = false;
        return;
      }
      if (words.length !== 2) return;

      const navHeight = parseFloat(getComputedStyle(root).getPropertyValue("--intro-nav-height")) || 76;
      const distance = root.offsetHeight - height;
      const p = clamp((navHeight - root.getBoundingClientRect().top) / Math.max(1, distance));
      const swap = smooth(0.2, 0.31, p);
      const zoom = smooth(0.43, 0.88, p);
      const copyOpacity = 1 - smooth(0.39, 0.52, p);
      for (const element of [copy.current, sample.current]) {
        if (!element) continue;
        element.style.opacity = String(copyOpacity);
        element.inert = copyOpacity < 0.05;
      }
      if (scrollHint.current) {
        scrollHint.current.style.opacity = String(1 - smooth(0.1, 0.2, p));
        scrollHint.current.inert = p > 0.2;
      }
      if (sceneCopy.current) {
        const opacity = smooth(0.85, 0.96, p);
        sceneCopy.current.style.opacity = String(opacity);
        sceneCopy.current.inert = opacity < 0.05;
      }
      if (photo.current) photo.current.style.transform = `scale(${1.055 - zoom * 0.055})`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      paper.style.opacity = zoom >= 0.999 ? "0" : "1";
      if (zoom >= 0.999) return;
      ctx.fillStyle = pattern || paperColor;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "destination-out";

      words.forEach((word, index) => {
        const opacity = index === 0 ? 1 - swap : swap;
        if (opacity <= 0) return;
        ctx.save();
        ctx.globalAlpha = opacity;
        const scale = index === 1 ? Math.exp(Math.log(160) * zoom * zoom) : 1;
        ctx.translate(word.originX, word.originY);
        ctx.scale(scale, scale);
        ctx.translate(-word.originX, -word.originY);
        ctx.font = `400 ${word.size}px ${family}`;
        ctx.fillStyle = "#000";
        ctx.fillText(word.word, word.x, word.y);
        ctx.restore();
      });
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const resize = () => {
      if (disposed || !fontsLoaded) return;
      const style = getComputedStyle(viewport);
      family = style.getPropertyValue("--font-hindi-display").trim() || "serif";
      paperColor = style.getPropertyValue("--intro-paper").trim();
      inkColor = style.getPropertyValue("--intro-ink").trim();
      const rect = viewport.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      if (!width || !height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      paper.width = Math.round(width * dpr);
      paper.height = Math.round(height * dpr);
      words = ["मेहनत", "नामा"].map((word) => measureWord(word, width, height, family));
      const tile = document.createElement("canvas");
      tile.width = tile.height = 24;
      const tileCtx = tile.getContext("2d")!;
      tileCtx.fillStyle = paperColor;
      tileCtx.fillRect(0, 0, 24, 24);
      tileCtx.fillStyle = inkColor;
      tileCtx.globalAlpha = 0.1;
      tileCtx.beginPath();
      tileCtx.arc(12, 12, 0.8, 0, Math.PI * 2);
      tileCtx.fill();
      pattern = ctx.createPattern(tile, "repeat");
      root.dataset.canvasReady = "true";
      schedule();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(viewport);
    const themeObserver = new MutationObserver(resize);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-text-size"] });
    window.addEventListener("scroll", schedule, { passive: true });
    motion.addEventListener("change", resize);
    const ready = async () => {
      family = getComputedStyle(viewport).getPropertyValue("--font-hindi-display").trim() || "serif";
      // A failed font request must not disable the scroll interaction.
      await document.fonts.load(`400 100px ${family.split(",")[0]}`, "मेहनतनामा").catch(() => []);
      fontsLoaded = true;
      if (!disposed) resize();
    };
    void ready();
    return () => {
      disposed = true;
      observer.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("scroll", schedule);
      motion.removeEventListener("change", resize);
      cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  return (
    <section ref={section} className={`intro ${hindi.variable}`} aria-labelledby="hero-title">
      <div ref={stage} className="intro-stage">
        <div ref={photo} className="intro-photo">
          <Image
            src="/images/hisaab-kitab.webp"
            alt="A man carefully writes his daily earnings in an open हिसाब-किताब ledger at his shop."
            fill
            sizes="100vw"
            preload
          />
        </div>
        <div className="intro-shade" aria-hidden="true" />
        <canvas ref={canvas} className="intro-paper" aria-hidden="true" />
        <h1 id="hero-title" className="intro-fallback" aria-label="मेहनतनामा — हर मेहनत का हिसाब।">
          <span>मेहनत</span><span className="intro-fallback-second">नामा</span>
        </h1>
        <div ref={copy} className="intro-copy">
          <p className="intro-note" lang="hi">आपकी मेहनत। आपकी कमाई।</p>
          <h2>Har mehnat<br />ka hisaab.</h2>
          <p className="intro-description">काम और कमाई का अपना हिसाब।<br />बस बोलें, जाँचें और दर्ज करें।</p>
          <div className="intro-actions">
            <Link href="/app" className={buttonVariants({ size: "lg" })}>अपना हिसाब शुरू करें</Link>
          </div>
        </div>
        <div ref={sample} className="intro-entry hard-shadow-lg">
          <p className="intro-entry-label">A day’s work · एक दिन का हिसाब</p>
          <p className="intro-entry-spoken">“18 पीस किए, 22 रुपये के।<br />150 रुपये मिल गए।”</p>
          <div className="intro-entry-total"><span>अभी बाकी</span><Money paise={24600} size="lg" /></div>
          <p className="intro-entry-note">An example. Your entries stay on your device.</p>
        </div>
        <a ref={scrollHint} className="intro-scroll" href="#hisaab-story">
          <span>Scroll to unfold</span><ChevronDown size={20} aria-hidden="true" />
        </a>
        <div ref={sceneCopy} className="intro-scene-copy">
          <p className="intro-scene-kicker">मेहनत + नामा</p>
          <h2>हर मेहनत का हिसाब।</h2>
          <p>किताब से शुरू हुआ। अब आपकी आवाज़ से।</p>
          <span className="intro-scene-credit">Illustrative AI-created scene</span>
        </div>
      </div>
    </section>
  );
}
