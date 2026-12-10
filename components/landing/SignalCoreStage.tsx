"use client";

import React, { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SignalCoreFallback } from "./SignalCoreFallback";
import type { HeroOverlayRefs } from "./SignalCoreCanvas";

function supportsWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

const LazySignalCoreCanvas = dynamic(() => import("./SignalCoreCanvas"), {
  ssr: false,
  loading: () => (
    <SignalCoreFallback label="SignalDesk ordered signal core visual" />
  ),
});

const BEAT_CAPTIONS = [
  "01 NOISE",
  "02 INTEGRITY GATE",
  "03 EVIDENCE",
  "04 SIGNAL",
];

export function SignalCoreStage() {
  const heroRef = useRef<HTMLElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const scrollHintRef = useRef<HTMLDivElement>(null);
  const revealCtaRef = useRef<HTMLDivElement>(null);
  const beatRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const overlayRefs = useMemo<HeroOverlayRefs>(
    () => ({
      canvasWrapRef,
      progressBarRef,
      scrollHintRef,
      revealCtaRef,
      beatRefs,
    }),
    []
  );

  const [useStaticFallback, setUseStaticFallback] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const lowEnd =
      typeof navigator !== "undefined" &&
      typeof navigator.hardwareConcurrency === "number" &&
      navigator.hardwareConcurrency <= 4;
    return reducedMotion || lowEnd || !supportsWebGL();
  });

  return (
    <section
      id="hero-stage"
      ref={heroRef}
      aria-labelledby="hero-heading"
      className={
        useStaticFallback
          ? "relative h-screen min-h-[540px] w-full overflow-hidden bg-[#07090C]"
          : "relative h-[400vh] w-full bg-[#07090C]"
      }
    >
      <h1 id="hero-heading" className="sr-only">
        SignalDesk — Evidence first. Uncertainty visible.
      </h1>

      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {/* Full-viewport 3D Signal Core OR static SVG fallback */}
        <div ref={canvasWrapRef} className="absolute inset-0">
          {useStaticFallback ? (
            <SignalCoreFallback label="Static signal core visual showing ordered evidence structure" />
          ) : (
            <LazySignalCoreCanvas
              heroSectionRef={heroRef}
              overlayRefs={overlayRefs}
              onWebGLFailed={() => setUseStaticFallback(true)}
            />
          )}
        </div>

        {/* Minimal Overlay: Wordmark top-left, Open SignalDesk top-right, Beat captions + Scroll hint */}
        <div className="pointer-events-none relative z-10 flex h-full flex-col justify-between px-6 py-6 sm:px-10 sm:py-8">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/"
              className="pointer-events-auto font-serif text-xl tracking-tight text-[#F2EBDD] hover:text-[#FFB020] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB020]"
            >
              SignalDesk
            </Link>

            <Link
              href="/desk"
              className="pointer-events-auto inline-flex items-center gap-2 border border-[#FFB020] bg-[#FFB020] px-4 py-2 text-xs font-semibold text-[#07090C] transition-colors hover:border-[#F2EBDD] hover:bg-[#F2EBDD] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB020]"
            >
              <span>Open SignalDesk</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex items-end justify-between gap-4">
            {/* Beat captions + thin vertical progress line */}
            <div className="flex items-center gap-3">
              <div
                className="h-12 w-px bg-[#F2EBDD]/20 overflow-hidden"
                aria-hidden="true"
              >
                <div
                  ref={progressBarRef}
                  className="h-full w-full origin-top bg-[#FFB020]"
                  style={{ transform: useStaticFallback ? "scaleY(1)" : "scaleY(0.05)" }}
                />
              </div>
              <div className="relative h-5 w-44">
                {BEAT_CAPTIONS.map((caption, idx) => (
                  <span
                    key={caption}
                    ref={(el) => {
                      beatRefs.current[idx] = el;
                    }}
                    className="absolute inset-0 font-mono text-[11px] uppercase tracking-[0.2em] text-[#F2EBDD]/80 transition-opacity duration-200"
                    style={{
                      opacity: useStaticFallback
                        ? idx === 3
                          ? 1
                          : 0
                        : idx === 0
                          ? 1
                          : 0,
                    }}
                  >
                    {caption}
                  </span>
                ))}
              </div>
            </div>

            {/* Center/bottom reveal CTA at Beat 4 */}
            <div
              ref={revealCtaRef}
              className="hidden sm:block transition-opacity duration-200"
              style={{
                opacity: useStaticFallback ? 1 : 0,
                pointerEvents: useStaticFallback ? "auto" : "none",
              }}
            >
              <Link
                href="/desk"
                className="inline-flex items-center gap-2 border border-[#6EE7D8]/50 bg-[#0D1318]/90 px-5 py-2.5 font-mono text-xs font-semibold text-[#6EE7D8] hover:border-[#FFB020] hover:text-[#FFB020]"
              >
                <span>Enter Research Desk</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div
              ref={scrollHintRef}
              className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#F2EBDD]/75"
              style={{ opacity: useStaticFallback ? 0 : 1 }}
            >
              Scroll
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
