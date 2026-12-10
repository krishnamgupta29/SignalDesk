"use client";

import React, { useEffect, useRef, useState } from "react";
import { ShieldCheck, Database, Scale, Gavel, Compass } from "lucide-react";

const STEPS = [
  {
    num: "01",
    title: "Integrity Gate",
    badge: "Runs first",
    badgeTone: "text-[#A62C2B] border-[#A62C2B]/30 bg-[#A62C2B]/8",
    description:
      "Prompt injections, forged exchange notices, and uncorroborated rumours are quarantined before synthesis. User-entered text stays SocialUnverified.",
    icon: ShieldCheck,
  },
  {
    num: "02",
    title: "Research",
    badge: "Source-tagged",
    badgeTone: "text-[#4B5CC4] border-[#4B5CC4]/30 bg-[#4B5CC4]/8",
    description:
      "Gathers NSE MCP delayed quotes (1–3 min), Bhavcopy EOD history, and official NSE/RBI RSS metadata with retrieval timestamps.",
    icon: Database,
  },
  {
    num: "03",
    title: "Bull / Bear Debate",
    badge: "Opposing views",
    badgeTone: "text-[#146C43] border-[#146C43]/30 bg-[#146C43]/8",
    description:
      "Two separate analytical roles argue the strongest evidence-backed upside and downside cases without inventing external facts.",
    icon: Scale,
  },
  {
    num: "04",
    title: "Judge Synthesis",
    badge: "Citation-checked",
    badgeTone: "text-[#12231C] border-[#12231C]/25 bg-[#12231C]/5",
    description:
      "Reconciles disagreement, keeps unresolved questions visible, and drops or downgrades any claim whose passage cannot be resolved.",
    icon: Gavel,
  },
  {
    num: "05",
    title: "Probabilistic Forecast",
    badge: "20 trading sessions",
    badgeTone: "text-[#C96A1B] border-[#C96A1B]/35 bg-[#C96A1B]/10",
    description:
      "Commits to a bounded 15%–85% outperformance probability vs benchmark with an uncertainty band — never false certainty or guaranteed returns.",
    icon: Compass,
  },
];

export function ProcessSequence() {
  const sectionRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    );
  });

  useEffect(() => {
    if (visible) return;
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      aria-labelledby="process-heading"
      className="border-t border-[#DCD5C6] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#4B5CC4]">
              01 · Research Pipeline
            </p>
            <h2
              id="process-heading"
              className="mt-3 font-serif text-3xl font-medium tracking-tight text-[#12231C] sm:text-4xl"
            >
              From noise to a reasoned view
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#3B4D44] lg:col-span-5">
            Every input passes through deterministic trust checks before an
            analyst role can cite it. Manipulated or unverified claims are
            isolated rather than treated as market facts.
          </p>
        </div>

        {/* Connected Editorial Sequence */}
        <div className="relative mt-12">
          {/* Connecting hairline on desktop */}
          <div
            className="pointer-events-none absolute left-0 right-0 top-7 hidden h-px bg-[#CFC7B4] lg:block"
            aria-hidden="true"
          />

          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.num}
                  style={{ transitionDelay: `${idx * 60}ms` }}
                  className={`relative flex flex-col border border-[#DCD5C6] bg-[#FCFBF7] p-5 transition-all duration-500 motion-reduce:transition-none ${
                    visible
                      ? "translate-y-0 opacity-100"
                      : "translate-y-3 opacity-0"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center border border-[#DCD5C6] bg-[#F7F4ED] text-[#12231C]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#5E6F66] tabular-nums">
                      {step.num}
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-semibold tracking-tight text-[#12231C]">
                    {step.title}
                  </h3>

                  <span
                    className={`mt-2 inline-flex w-fit items-center border px-2 py-0.5 font-mono text-[10px] font-medium ${step.badgeTone}`}
                  >
                    {step.badge}
                  </span>

                  <p className="mt-3 text-xs leading-relaxed text-[#3B4D44]">
                    {step.description}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
