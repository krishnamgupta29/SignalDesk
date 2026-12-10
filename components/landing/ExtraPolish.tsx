"use client";

import React, { useEffect, useRef, useState } from "react";

export function KineticBand() {
  const phrase = "EVIDENCE · CITATIONS · SHOCK LAB · PAPER ONLY";
  const rows = [0, 1, 2, 3];
  return (
    <div
      aria-hidden="true"
      className="relative overflow-hidden border-y border-[#F2EBDD]/12 bg-[#07090C] py-6 select-none"
    >
      <div className="sd-marquee-track font-serif text-4xl tracking-tight sm:text-6xl">
        {rows.map((i) => (
          <span
            key={i}
            className="px-6"
            style={{
              color: "transparent",
              WebkitTextStroke: "1px rgba(242, 235, 221, 0.22)",
            }}
          >
            {phrase}
          </span>
        ))}
      </div>
      <div className="sd-marquee-track-rev mt-2 font-serif text-4xl italic tracking-tight sm:text-6xl">
        {rows.map((i) => (
          <span
            key={i}
            className="px-6"
            style={{
              color: "transparent",
              WebkitTextStroke: "1px rgba(255, 176, 32, 0.28)",
            }}
          >
            {phrase}
          </span>
        ))}
      </div>
    </div>
  );
}

const STATS = [
  { target: 20, suffix: "", label: "trading sessions" },
  { target: 8, suffix: "", label: "live NSE symbols" },
  { target: 3, suffix: "", label: "shock scenarios" },
  { target: 100, suffix: "%", label: "cited claims" },
];

export function StatsStrip() {
  const ref = useRef<HTMLDivElement>(null);
  const [counts, setCounts] = useState<number[]>(() =>
    STATS.map((s) => s.target)
  );
  const [started, setStarted] = useState(false);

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

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || started) return;
        setStarted(true);
        observer.disconnect();

        const start = performance.now();
        const duration = 850;
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setCounts(STATS.map((s) => Math.round(s.target * eased)));
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [started]);

  return (
    <section
      ref={ref}
      aria-label="Platform facts"
      className="border-b border-[#F2EBDD]/12 bg-[#0D1318] py-10"
    >
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-6 px-4 sm:px-8 lg:grid-cols-4">
        {STATS.map((s, idx) => (
          <div
            key={s.label}
            className="border-l border-[#FFB020]/45 pl-4"
          >
            <div className="font-serif text-3xl text-[#F2EBDD] tabular-nums sm:text-4xl">
              {counts[idx]}
              {s.suffix}
            </div>
            <div className="mt-1 font-mono text-[11px] uppercase tracking-wider text-[#F2EBDD]/70">
              {s.label}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function CursorGlow() {
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(max-width: 1023px)").matches
    ) {
      return;
    }

    let x = -500;
    let y = -500;
    let rafId = 0;

    const apply = () => {
      rafId = 0;
      if (glowRef.current) {
        glowRef.current.style.background = `radial-gradient(420px circle at ${x}px ${y}px, rgba(255, 176, 32, 0.07), transparent 70%)`;
      }
    };

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!rafId) rafId = requestAnimationFrame(apply);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={glowRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 hidden lg:block"
    />
  );
}
