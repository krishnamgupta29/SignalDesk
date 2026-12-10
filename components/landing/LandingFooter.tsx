import React from "react";
import Link from "next/link";
import { Activity } from "lucide-react";

export function LandingFooter() {
  return (
    <footer className="border-t border-[#DCD5C6] bg-[#F1EDE3] py-12 text-[#3B4D44]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
            >
              <span className="flex h-7 w-7 items-center justify-center border border-[#12231C]/25 bg-[#FCFBF7] text-[#146C43]">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-semibold tracking-tight">SignalDesk</span>
            </Link>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#3B4D44]">
              Evidence first. Uncertainty visible. An educational AI-assisted
              research workspace for first-time Indian retail investors.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#12231C]">
              Navigation
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link
                  href="/"
                  className="hover:text-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
                >
                  Overview (Landing)
                </Link>
              </li>
              <li>
                <Link
                  href="/desk"
                  className="font-medium text-[#146C43] hover:text-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
                >
                  Open Research Desk
                </Link>
              </li>
              <li>
                <a
                  href="#how-it-works"
                  className="hover:text-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
                >
                  From noise to a reasoned view
                </a>
              </li>
              <li>
                <a
                  href="#evidence-trail"
                  className="hover:text-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
                >
                  Every claim has a trail
                </a>
              </li>
              <li>
                <a
                  href="#shock-portfolio"
                  className="hover:text-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
                >
                  Shock Lab &amp; Paper Risk
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3 text-xs leading-relaxed">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#12231C]">
              Source Freshness &amp; Disclaimer
            </h3>
            <p>
              <strong>Source status:</strong> Live mode uses NSE MCP CM Market
              quotes (NSE states ~1–3 min delay), Bhavcopy EOD history, and
              official NSE/RBI RSS feeds. Retail sentiment is currently{" "}
              <code className="font-mono text-[11px] text-[#12231C]">
                UNAVAILABLE
              </code>
              ; analysis defaults to{" "}
              <code className="font-mono text-[11px] text-[#12231C]">
                LOCAL_DETERMINISTIC
              </code>{" "}
              unless a server Gemini key is configured.
            </p>
            <p className="text-[#5E6F66]">
              <strong>Educational use only:</strong> SignalDesk is a paper-only
              research tool. It does not provide investment advice, connect to a
              brokerage, or promise returns.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
