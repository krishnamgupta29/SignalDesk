"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Activity, ArrowUp } from "lucide-react";

export function LandingFooter() {
  const footerRef = useRef<HTMLElement>(null);
  const [fillPct, setFillPct] = useState(100);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const updateFill = () => {
      const el = footerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const atBottom =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 24;
      const progress = atBottom
        ? 1
        : Math.max(
            0,
            Math.min(
              1,
              (window.innerHeight - rect.top) /
                Math.max(200, rect.height * 0.65)
            )
          );
      setFillPct(Math.round(progress * 100));
    };

    updateFill();
    window.addEventListener("scroll", updateFill, { passive: true });
    return () => window.removeEventListener("scroll", updateFill);
  }, []);

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }

  return (
    <footer
      ref={footerRef}
      className="relative overflow-hidden border-t border-[#F2EBDD]/12 bg-[#07090C] pt-14 pb-10 text-[#F2EBDD]/80 lg:pl-20"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[#F2EBDD] hover:text-[#FFB020]"
            >
              <span className="flex h-7 w-7 items-center justify-center border border-[#F2EBDD]/20 bg-[#0D1318] text-[#FFB020]">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-serif text-lg tracking-tight">
                SignalDesk
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#F2EBDD]/75">
              Evidence first. Uncertainty visible. An educational AI-assisted
              research workspace for first-time Indian retail investors.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {["Live NSE MCP", "Paper only", "EN / हिन्दी"].map((chip) => (
                <span
                  key={chip}
                  className="border border-[#F2EBDD]/18 bg-[#0D1318] px-2.5 py-1 font-mono text-[10px] text-[#6EE7D8]"
                >
                  {chip}
                </span>
              ))}
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F2EBDD]">
              Navigation
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/" className="hover:text-[#FFB020]">
                  Overview (Landing)
                </Link>
              </li>
              <li>
                <Link
                  href="/desk"
                  className="font-medium text-[#FFB020] hover:text-[#F2EBDD]"
                >
                  Open SignalDesk
                </Link>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#FFB020]">
                  From noise to a reasoned view
                </a>
              </li>
              <li>
                <a href="#evidence-trail" className="hover:text-[#FFB020]">
                  Every claim has a trail
                </a>
              </li>
              <li>
                <a href="#shock-portfolio" className="hover:text-[#FFB020]">
                  Shock Lab &amp; Paper Risk
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-5 space-y-3 text-xs leading-relaxed">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F2EBDD]">
              Source Freshness &amp; Disclaimer
            </h3>
            <p className="text-[#F2EBDD]/75">
              <strong className="text-[#F2EBDD]">Source status:</strong> Live
              mode uses NSE MCP CM Market quotes (NSE states ~1–3 min delay),
              Bhavcopy EOD history, and official NSE/RBI RSS feeds. Retail
              sentiment is{" "}
              <code className="font-mono text-[11px] text-[#FFB020]">
                UNAVAILABLE
              </code>
              ; analysis defaults to{" "}
              <code className="font-mono text-[11px] text-[#6EE7D8]">
                LOCAL_DETERMINISTIC
              </code>{" "}
              unless a server Gemini key is configured.
            </p>
            <p className="text-[#F2EBDD]/65">
              <strong className="text-[#F2EBDD]">Educational use only:</strong>{" "}
              SignalDesk is a paper-only research tool. It does not provide
              investment advice, connect to a brokerage, or promise returns.
            </p>
          </div>
        </div>

        {/* Giant Outlined Wordmark with Scroll-Linked Fill */}
        <div
          aria-hidden="true"
          className="mt-12 select-none overflow-hidden border-t border-[#F2EBDD]/10 pt-6"
        >
          <div
            className="font-serif text-[16vw] leading-[0.88] tracking-tight sm:text-[13vw] lg:text-[128px]"
            style={{
              WebkitTextStroke: "1px rgba(242, 235, 221, 0.28)",
              backgroundImage: `linear-gradient(90deg, rgba(255, 176, 32, 0.22) ${fillPct}%, transparent ${fillPct}%)`,
              WebkitBackgroundClip: "text",
              color: "transparent",
            }}
          >
            SignalDesk
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#F2EBDD]/10 pt-5 text-xs text-[#F2EBDD]/70">
          <span>Built for PromptWaves</span>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 border border-[#F2EBDD]/20 bg-[#0D1318] px-3 py-1.5 font-mono text-[11px] text-[#F2EBDD] transition-colors hover:border-[#FFB020] hover:text-[#FFB020]"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to top</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
