"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

const SECTIONS = [
  { id: "hero-stage", num: "01", label: "Signal Core" },
  { id: "how-it-works", num: "02", label: "Pipeline" },
  { id: "evidence-trail", num: "03", label: "Evidence Trail" },
  { id: "shock-portfolio", num: "04", label: "Shock & Risk" },
];

export function LeftSideRail() {
  const [activeId, setActiveId] = useState("hero-stage");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const elements = SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: 0.05 }
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <aside
      aria-label="Section index and quick desk launch"
      className="fixed bottom-0 left-0 top-0 z-30 hidden w-20 flex-col items-center justify-between border-r border-[#F2EBDD]/10 bg-[#07090C]/90 py-6 backdrop-blur-sm lg:flex"
    >
      {/* Top pill button -> /desk */}
      <Link
        href="/desk"
        className="group inline-flex flex-col items-center gap-1 rounded-full border border-[#FFB020]/50 bg-[#0D1318] px-2.5 py-2 text-[10px] font-semibold tracking-wide text-[#F2EBDD] transition-all hover:border-[#FFB020] hover:bg-[#FFB020] hover:text-[#07090C] hover:shadow-[0_0_18px_rgba(255,176,32,0.32)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB020]"
        aria-label="Open Desk"
      >
        <span className="font-mono uppercase leading-none">Desk</span>
        <ArrowRight
          className="h-3 w-3 text-[#FFB020] transition-colors group-hover:text-[#07090C]"
          aria-hidden="true"
        />
      </Link>

      {/* Vertical rotated watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none font-serif text-4xl tracking-[0.22em] uppercase opacity-[0.06]"
        style={{
          writingMode: "vertical-rl",
          transform: "rotate(180deg)",
          color: "transparent",
          WebkitTextStroke: "1px #F2EBDD",
        }}
      >
        SIGNALDESK
      </div>

      {/* Section index dots 01-04 */}
      <nav aria-label="Page sections" className="flex flex-col items-center gap-3">
        {SECTIONS.map((sec) => {
          const isActive = activeId === sec.id;
          return (
            <a
              key={sec.id}
              href={`#${sec.id}`}
              aria-label={`Jump to section ${sec.num}: ${sec.label}`}
              aria-current={isActive ? "location" : undefined}
              className="group flex items-center gap-1.5 rounded px-1 py-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB020]"
            >
              <span
                className={`font-mono text-[10px] tabular-nums transition-colors ${
                  isActive
                    ? "font-semibold text-[#FFB020]"
                    : "text-[#F2EBDD]/40 group-hover:text-[#F2EBDD]/80"
                }`}
              >
                {sec.num}
              </span>
              <span
                className={`h-1.5 w-1.5 rounded-full transition-all ${
                  isActive
                    ? "scale-125 bg-[#FFB020]"
                    : "bg-[#F2EBDD]/25 group-hover:bg-[#F2EBDD]/60"
                }`}
                aria-hidden="true"
              />
            </a>
          );
        })}
      </nav>
    </aside>
  );
}
