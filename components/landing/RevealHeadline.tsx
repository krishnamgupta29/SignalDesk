"use client";

import React, { useEffect, useRef, useState } from "react";

export function SectionAtmosphere() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div className="sd-layered-grid absolute inset-0 opacity-70" />
      <div className="sd-mesh-glow absolute -inset-12" />
      <div className="sd-film-grain absolute inset-0" />
    </div>
  );
}

export function RevealHeadline({
  id,
  eyebrow,
  eyebrowColor = "text-[#FFB020]",
  prefix,
  highlight,
}: {
  id: string;
  eyebrow: string;
  eyebrowColor?: string;
  prefix: string;
  highlight: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [animateReady, setAnimateReady] = useState(false);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const el = ref.current;
    if (!el) return;

    // Only animate entrance if below the fold when mounted
    const rect = el.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.92) {
      const raf = requestAnimationFrame(() => {
        setAnimateReady(true);
        setInView(false);
      });
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setInView(true);
            observer.disconnect();
          }
        },
        { threshold: 0.2 }
      );
      observer.observe(el);
      return () => {
        cancelAnimationFrame(raf);
        observer.disconnect();
      };
    }
  }, []);

  const showFinal = !animateReady || inView;

  return (
    <div ref={ref}>
      <p
        className={`font-mono text-[11px] uppercase tracking-[0.18em] transition-all duration-500 motion-reduce:transition-none ${eyebrowColor} ${
          showFinal ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        }`}
      >
        {eyebrow}
      </p>
      <h2
        id={id}
        className="mt-3 font-serif text-3xl font-normal tracking-tight text-[#F2EBDD] sm:text-5xl"
      >
        <span
          className="inline-block overflow-hidden align-bottom"
          style={{
            clipPath: showFinal ? "inset(0 0 0 0)" : "inset(0 0 100% 0)",
            transform: showFinal ? "translateY(0)" : "translateY(14px)",
            transition:
              "clip-path 550ms cubic-bezier(0.22,1,0.36,1), transform 550ms cubic-bezier(0.22,1,0.36,1)",
          }}
        >
          {prefix}
        </span>{" "}
        <span className="relative inline-block">
          <span
            className="inline-block italic text-[#F2EBDD]"
            style={{
              clipPath: showFinal ? "inset(0 0 0 0)" : "inset(0 0 100% 0)",
              transform: showFinal ? "translateY(0)" : "translateY(14px)",
              transition:
                "clip-path 650ms cubic-bezier(0.22,1,0.36,1) 90ms, transform 650ms cubic-bezier(0.22,1,0.36,1) 90ms",
            }}
          >
            {highlight}
          </span>
          <span
            aria-hidden="true"
            className="absolute -bottom-1 left-0 h-[2px] w-full origin-left bg-[#FFB020] transition-transform duration-700 delay-150 motion-reduce:transition-none"
            style={{
              transform: showFinal ? "scaleX(1)" : "scaleX(0)",
            }}
          />
        </span>
      </h2>
    </div>
  );
}

export function MarqueeTicker() {
  const phrase = "Integrity gate · Citations · Shock Lab · Paper only";
  const items = Array.from({ length: 6 }, (_, i) => i);

  return (
    <div
      className="relative overflow-hidden border-y border-[#F2EBDD]/12 bg-[#0D1318] py-3"
      aria-label={phrase}
    >
      <div className="sd-marquee-track font-mono text-[11px] uppercase tracking-[0.22em] text-[#F2EBDD]/75">
        {items.map((idx) => (
          <span key={idx} className="inline-flex items-center gap-6 px-4">
            <span>{phrase}</span>
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#FFB020]"
              aria-hidden="true"
            />
          </span>
        ))}
      </div>
    </div>
  );
}
