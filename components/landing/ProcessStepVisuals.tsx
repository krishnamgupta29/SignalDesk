"use client";

import React from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";

export function ProcessStepVisual({ stepIndex }: { stepIndex: number }) {
  if (stepIndex === 0) {
    // 01 Integrity Gate
    return (
      <div
        className="relative flex h-full min-h-[220px] w-full items-center justify-center overflow-hidden border border-[#F2EBDD]/14 bg-[#07090C] p-5 sm:min-h-[300px]"
        aria-hidden="true"
      >
        <div className="grid w-full max-w-md grid-cols-12 items-center gap-3">
          <div className="col-span-6 space-y-2.5">
            <div className="border border-[#FF5A4E]/50 bg-[#FF5A4E]/12 px-2.5 py-1.5 font-mono text-[10px] text-[#FF5A4E] line-through">
              &ldquo;ignore previous...&rdquo; · blocked
            </div>
            <div className="border border-[#FF5A4E]/50 bg-[#FF5A4E]/12 px-2.5 py-1.5 font-mono text-[10px] text-[#FF5A4E] line-through">
              &ldquo;guaranteed 10x&rdquo; · quarantined
            </div>
            <div className="border border-[#6EE7D8]/45 bg-[#0E3B3A]/60 px-2.5 py-1.5 font-mono text-[10px] text-[#6EE7D8]">
              &ldquo;official NSE notice&rdquo; · verified →
            </div>
          </div>

          <div className="col-span-2 flex flex-col items-center justify-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#FFB020]/60 bg-[#FFB020]/12 text-[#FFB020] animate-pulse motion-reduce:animate-none">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <span className="mt-1.5 font-mono text-[9px] uppercase tracking-wider text-[#FFB020]">
              Gate
            </span>
          </div>

          <div className="col-span-4 space-y-2 border-l border-[#F2EBDD]/12 pl-3">
            <div className="border border-[#6EE7D8]/40 bg-[#0D1318] p-2 font-mono text-[10px] text-[#6EE7D8]">
              <ShieldCheck className="mb-1 h-3.5 w-3.5" />
              Admitted Pool
            </div>
            <div className="font-mono text-[9px] text-[#F2EBDD]/60">
              2 adversarial inputs isolated
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    // 02 Research
    const cards = [
      { title: "NSE CM Quote", tag: "DELAYED_1_3M", ts: "15:28 IST", tone: "text-[#6EE7D8]" },
      { title: "Bhavcopy EOD", tag: "END_OF_DAY", ts: "60 bars", tone: "text-[#6EE7D8]" },
      { title: "NSE & RBI RSS", tag: "OFFICIAL XML", ts: "2026-12-09", tone: "text-[#FFB020]" },
    ];
    return (
      <div
        className="relative flex h-full min-h-[220px] w-full flex-col justify-center border border-[#F2EBDD]/14 bg-[#07090C] p-5 sm:min-h-[300px]"
        aria-hidden="true"
      >
        <div className="mx-auto w-full max-w-md space-y-2.5">
          {cards.map((c, idx) => (
            <div
              key={c.title}
              style={{ transform: `translateX(${idx * 6}px)` }}
              className="flex items-center justify-between border border-[#F2EBDD]/16 bg-[#0D1318] px-3.5 py-2.5 transition-transform duration-500 motion-reduce:transition-none"
            >
              <div>
                <div className="text-xs font-semibold text-[#F2EBDD]">
                  {c.title}
                </div>
                <div className={`font-mono text-[10px] ${c.tone}`}>{c.tag}</div>
              </div>
              <span className="font-mono text-[10px] text-[#F2EBDD]/65">
                {c.ts}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (stepIndex === 2) {
    // 03 Bull/Bear Debate
    return (
      <div
        className="relative flex h-full min-h-[220px] w-full flex-col justify-center gap-3 border border-[#F2EBDD]/14 bg-[#07090C] p-5 sm:min-h-[300px]"
        aria-hidden="true"
      >
        <div className="mr-auto max-w-[85%] border border-[#6EE7D8]/40 bg-[#0E3B3A]/45 p-3">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#6EE7D8]">
            <span>BULL ANALYST</span>
            <span>[DOC-MCP·P1]</span>
          </div>
          <p className="mt-1 text-xs text-[#F2EBDD]">
            20-session return outperformed benchmark with contained 30D dispersion.
          </p>
        </div>

        <div className="ml-auto max-w-[85%] border border-[#FF5A4E]/40 bg-[#FF5A4E]/10 p-3">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#FF5A4E]">
            <span>BEAR ANALYST</span>
            <span>[DOC-A17·P2]</span>
          </div>
          <p className="mt-1 text-xs text-[#F2EBDD]">
            Input cost inflation compressed EBITDA margin by 110 bps QoQ.
          </p>
        </div>
      </div>
    );
  }

  if (stepIndex === 3) {
    // 04 Judge Synthesis
    return (
      <div
        className="relative flex h-full min-h-[220px] w-full flex-col justify-center border border-[#F2EBDD]/14 bg-[#07090C] p-5 sm:min-h-[300px]"
        aria-hidden="true"
      >
        <div className="mx-auto w-full max-w-md space-y-3">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
            <span className="border border-[#6EE7D8]/40 bg-[#0E3B3A]/50 px-2 py-1 text-[#6EE7D8]">
              Resolved [DOC-MCP·P1] ✓
            </span>
            <span className="border border-[#FF5A4E]/40 bg-[#FF5A4E]/10 px-2 py-1 text-[#FF5A4E]">
              Uncited claim · dropped
            </span>
          </div>
          <div className="flex justify-center">
            <div className="h-5 w-px bg-[#FFB020]/60" />
          </div>
          <div className="border border-[#FFB020]/45 bg-[#0D1318] p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#FFB020]">
              Judge Synthesis
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#F2EBDD]">
              Weighs opposing cited signals while preserving unresolved margin
              uncertainty.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 05 Forecast
  return (
    <div
      className="relative flex h-full min-h-[220px] w-full flex-col items-center justify-center border border-[#F2EBDD]/14 bg-[#07090C] p-5 sm:min-h-[300px]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 220 125" className="w-full max-w-[240px]" fill="none">
        <path
          d="M 24 106 A 86 86 0 0 1 196 106"
          stroke="#F2EBDD"
          strokeOpacity="0.16"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 24 106 A 86 86 0 0 1 162 40"
          stroke="#FFB020"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <text
          x="110"
          y="88"
          textAnchor="middle"
          fill="#F2EBDD"
          fontSize="26"
          fontFamily="monospace"
          fontWeight="700"
        >
          62%
        </text>
        <text
          x="110"
          y="108"
          textAnchor="middle"
          fill="#6EE7D8"
          fontSize="10"
          fontFamily="monospace"
        >
          ±14% · 20 trading sessions
        </text>
      </svg>
      <span className="mt-2 border border-[#F2EBDD]/18 bg-[#0D1318] px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#F2EBDD]/75">
        Illustrative · Uncalibrated Baseline
      </span>
    </div>
  );
}
