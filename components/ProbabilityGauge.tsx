"use client";

import React, { useEffect, useState } from "react";
import { Language } from "@/lib/types";
import { t } from "@/lib/i18n";

type EvidenceStrength = "Low" | "Moderate" | "High";

const STRENGTH_LABEL: Record<EvidenceStrength, { en: string; hi: string }> = {
  Low: { en: "Limited", hi: "सीमित" },
  Moderate: { en: "Moderate", hi: "मध्यम" },
  High: { en: "Strong", hi: "मजबूत" },
};

export function ProbabilityGauge({
  probabilityPct,
  uncertaintyBandPct,
  evidenceStrength,
  lang,
}: {
  probabilityPct: number;
  uncertaintyBandPct: number;
  evidenceStrength: EvidenceStrength;
  lang: Language;
}) {
  const copy = t(lang);
  const [animatedPct, setAnimatedPct] = useState<number | null>(null);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const duration = 600;
    const from = 50;
    const to = probabilityPct;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedPct(Math.round(from + (to - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [probabilityPct]);

  const displayPct = animatedPct ?? probabilityPct;

  const radius = 56;
  const arcLength = Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, displayPct));
  const strokeDashoffset = arcLength - (clamped / 100) * arcLength;

  const toneColor =
    probabilityPct > 55
      ? "#6EE7D8"
      : probabilityPct < 45
        ? "#FF5A4E"
        : "#FFB020";

  return (
    <div className="flex flex-col items-center rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#07090C] px-5 py-4 text-center">
      <div className="relative h-20 w-36">
        <svg
          viewBox="0 0 140 82"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label={`${probabilityPct}% probability plus or minus ${uncertaintyBandPct}%`}
        >
          <path
            d="M 14 70 A 56 56 0 0 1 126 70"
            fill="none"
            stroke="rgba(242,235,221,0.12)"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 14 70 A 56 56 0 0 1 126 70"
            fill="none"
            stroke={toneColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={arcLength}
            strokeDashoffset={strokeDashoffset}
            className="transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none"
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex items-baseline justify-center gap-1 font-mono tabular-nums">
          <span className="text-3xl font-bold text-[#F2EBDD]">
            {displayPct}%
          </span>
          <span className="text-sm text-[#F2EBDD]/65">
            ±{uncertaintyBandPct}%
          </span>
        </div>
      </div>

      <span className="mt-2 inline-flex items-center rounded-full border border-[rgba(242,235,221,0.14)] bg-[#0D1318] px-3 py-1 text-xs font-medium text-[#F2EBDD]/85">
        {copy.evidenceLabel}: {STRENGTH_LABEL[evidenceStrength][lang]}
      </span>
      <p className="mt-1.5 text-xs text-[#F2EBDD]/60">
        {copy.estimateNotPromise}
      </p>
    </div>
  );
}
