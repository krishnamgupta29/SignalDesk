import React from "react";
import Link from "next/link";
import { Activity, ArrowRight } from "lucide-react";

export function LandingHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-[#DCD5C6] bg-[#F7F4ED]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
        >
          <span className="flex h-8 w-8 items-center justify-center border border-[#12231C]/25 bg-[#FCFBF7] text-[#146C43]">
            <Activity className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-bold tracking-tight text-[#12231C]">
              SignalDesk
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-wider text-[#5E6F66] sm:inline">
              India Equity Research · Paper Only
            </span>
          </div>
        </Link>

        <nav
          aria-label="Landing page navigation"
          className="hidden items-center gap-6 text-xs font-medium text-[#3B4D44] md:flex"
        >
          <a
            href="#how-it-works"
            className="hover:text-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
          >
            How it works
          </a>
          <a
            href="#evidence-trail"
            className="hover:text-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
          >
            Evidence trail
          </a>
          <a
            href="#shock-portfolio"
            className="hover:text-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
          >
            Shock &amp; Risk
          </a>
        </nav>

        <Link
          href="/desk"
          className="inline-flex items-center gap-1.5 border border-[#12231C] bg-[#12231C] px-3.5 py-2 text-xs font-semibold text-[#FCFBF7] transition-colors hover:bg-[#146C43] hover:border-[#146C43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
        >
          <span>Open SignalDesk</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
