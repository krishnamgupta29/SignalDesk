"use client";

import React, { useEffect, useRef, useState } from "react";
import { RevealHeadline, SectionAtmosphere } from "./RevealHeadline";
import { ProcessStepVisual } from "./ProcessStepVisuals";

const STEPS = [
  {
    num: "01",
    title: "Integrity Gate",
    description:
      "Prompt injections, forged exchange notices, and uncorroborated rumours are quarantined before synthesis.",
    detail: "Unicode NFKC + hidden HTML scan + split-passage detection",
  },
  {
    num: "02",
    title: "Research",
    description:
      "Pulls NSE MCP delayed quotes (1–3 min), Bhavcopy EOD history, and official NSE/RBI RSS metadata.",
    detail: "Server-only allowlisted MCP tools & official RSS XML",
  },
  {
    num: "03",
    title: "Bull / Bear Debate",
    description:
      "Two separate analytical roles argue the strongest evidence-backed upside and downside cases.",
    detail: "Distinct categorised patterns & optional parallel LLM calls",
  },
  {
    num: "04",
    title: "Judge Synthesis",
    description:
      "Reconciles disagreement, keeps unresolved questions visible, and drops any uncited claim.",
    detail: "Post-validated via resolvePassageForEntity()",
  },
  {
    num: "05",
    title: "Probabilistic Forecast",
    description:
      "Commits to a bounded 15%–85% outperformance probability vs NIFTY 50 over 20 trading sessions.",
    detail: "Pure numerical baseline — never invented by an LLM",
  },
];

export function ProcessSequence() {
  const sectionRef = useRef<HTMLElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onMq);

    if (mq.matches) {
      return () => mq.removeEventListener("change", onMq);
    }

    let rafId = 0;
    const updateStepFromScroll = () => {
      rafId = 0;
      const el = sectionRef.current;
      if (!el) return;
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = (window.scrollY - el.offsetTop) / scrollable;
      const p = Math.max(0, Math.min(0.9999, raw));
      const idx = Math.min(STEPS.length - 1, Math.floor(p * STEPS.length));
      setActiveIdx((prev) => (prev === idx ? prev : idx));
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateStepFromScroll);
    };

    updateStepFromScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      mq.removeEventListener("change", onMq);
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  function jumpToStep(idx: number) {
    const el = sectionRef.current;
    if (!el) return;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetY =
      el.offsetTop + (idx / STEPS.length) * scrollable + 12;
    window.scrollTo({
      top: targetY,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }

  if (reducedMotion) {
    return (
      <section
        id="how-it-works"
        aria-labelledby="process-heading"
        className="relative overflow-hidden border-t border-[#F2EBDD]/12 bg-[#0D1318] py-16 sm:py-24"
      >
        <SectionAtmosphere />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-8">
          <RevealHeadline
            id="process-heading"
            eyebrow="01 · Research Pipeline"
            eyebrowColor="text-[#FFB020]"
            prefix="From noise to a"
            highlight="reasoned view"
          />
          <ol className="mt-10 space-y-6">
            {STEPS.map((step, idx) => (
              <li
                key={step.num}
                className="grid gap-6 border border-[#F2EBDD]/14 bg-[#07090C] p-6 lg:grid-cols-12 lg:items-center"
              >
                <div className="lg:col-span-6">
                  <div className="font-mono text-xs text-[#FFB020]">
                    {step.num} / 05
                  </div>
                  <h3 className="mt-2 font-serif text-2xl text-[#F2EBDD]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#F2EBDD]/80">
                    {step.description}
                  </p>
                  <p className="mt-3 font-mono text-[11px] text-[#6EE7D8]">
                    {step.detail}
                  </p>
                </div>
                <div className="lg:col-span-6">
                  <ProcessStepVisual stepIndex={idx} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  const step = STEPS[activeIdx];

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      aria-labelledby="process-heading"
      className="relative h-[520vh] border-t border-[#F2EBDD]/12 bg-[#0D1318]"
    >
      <div className="sticky top-0 flex h-screen w-full flex-col justify-center overflow-hidden">
        <SectionAtmosphere />

        <div className="relative z-10 mx-auto w-full max-w-[1280px] px-4 sm:px-8">
          <div className="mb-6 sm:mb-10">
            <RevealHeadline
              id="process-heading"
              eyebrow="01 · Research Pipeline"
              eyebrowColor="text-[#FFB020]"
              prefix="From noise to a"
              highlight="reasoned view"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
            {/* Left vertical progress rail with 5 labelled ticks */}
            <nav
              aria-label="Pipeline step navigation"
              className="flex flex-row gap-2 overflow-x-auto pb-1 lg:col-span-2 lg:flex-col lg:gap-3"
            >
              {STEPS.map((s, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => jumpToStep(idx)}
                    aria-current={isActive ? "step" : undefined}
                    className={`flex shrink-0 items-center gap-2 border-l-2 px-2.5 py-1 text-left font-mono text-[11px] transition-colors ${
                      isActive
                        ? "border-[#FFB020] text-[#FFB020]"
                        : "border-[#F2EBDD]/15 text-[#F2EBDD]/55 hover:text-[#F2EBDD]"
                    }`}
                  >
                    <span className="tabular-nums">{s.num}</span>
                    <span className="hidden sm:inline">{s.title}</span>
                  </button>
                );
              })}
            </nav>

            {/* Center: Outlined step number + serif title + description + mono detail */}
            <div className="lg:col-span-5">
              <div
                aria-hidden="true"
                className="font-serif text-6xl leading-none sm:text-8xl"
                style={{
                  color: "transparent",
                  WebkitTextStroke: "1px rgba(255, 176, 32, 0.55)",
                }}
              >
                {step.num}
              </div>
              <h3 className="mt-2 font-serif text-3xl font-normal tracking-tight text-[#F2EBDD] sm:text-4xl">
                {step.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#F2EBDD]/85 sm:text-base">
                {step.description}
              </p>
              <div className="mt-4 border-l-2 border-[#6EE7D8]/60 pl-3 font-mono text-xs text-[#6EE7D8]">
                {step.detail}
              </div>
            </div>

            {/* Right: Step-specific SVG/CSS visual */}
            <div className="lg:col-span-5">
              <ProcessStepVisual stepIndex={activeIdx} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
