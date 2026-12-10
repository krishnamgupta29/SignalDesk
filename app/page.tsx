import React from "react";
import Link from "next/link";
import { ArrowRight, ArrowDown } from "lucide-react";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { SignalCoreStage } from "@/components/landing/SignalCoreStage";
import { ProcessSequence } from "@/components/landing/ProcessSequence";
import { EvidenceTrailSection } from "@/components/landing/EvidenceTrailSection";
import { ShockAndPortfolioSection } from "@/components/landing/ShockAndPortfolioSection";
import { LandingFooter } from "@/components/landing/LandingFooter";

export default function Home() {
  return (
    <div
      className="min-h-screen bg-[#F7F4ED] text-[#12231C] selection:bg-[#4B5CC4]/20 selection:text-[#12231C]"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(18, 35, 28, 0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(18, 35, 28, 0.035) 1px, transparent 1px)",
        backgroundSize: "64px 64px",
      }}
    >
      <LandingHeader />

      <main>
        {/* 1. HERO / THE SIGNAL CORE */}
        <section
          aria-labelledby="hero-heading"
          className="py-12 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
              <div className="lg:col-span-6">
                <div className="inline-flex items-center gap-2 border border-[#DCD5C6] bg-[#FCFBF7] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[#3B4D44]">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#C96A1B]"
                    aria-hidden="true"
                  />
                  Evidence-First Market Research
                </div>

                <h1
                  id="hero-heading"
                  className="mt-6 font-serif text-4xl font-medium leading-[1.08] tracking-tight text-[#12231C] sm:text-5xl lg:text-[56px]"
                >
                  Find the signal.{" "}
                  <span className="italic text-[#146C43]">
                    See the evidence.
                  </span>
                </h1>

                <p className="mt-6 max-w-xl text-base leading-relaxed text-[#3B4D44] sm:text-lg">
                  SignalDesk is an educational research workspace for first-time
                  Indian retail investors. It checks market claims against
                  primary sources, debates opposing Bull and Bear views, and
                  enforces paper-portfolio risk limits.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href="/desk"
                    className="inline-flex items-center gap-2 border border-[#12231C] bg-[#12231C] px-5 py-3 text-sm font-semibold text-[#FCFBF7] transition-colors hover:border-[#146C43] hover:bg-[#146C43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43]"
                  >
                    <span>Open SignalDesk</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>

                  <a
                    href="#how-it-works"
                    className="inline-flex items-center gap-2 border border-[#CFC7B4] bg-[#FCFBF7] px-5 py-3 text-sm font-medium text-[#12231C] transition-colors hover:border-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B5CC4]"
                  >
                    <span>See how it works</span>
                    <ArrowDown className="h-4 w-4 text-[#4B5CC4]" aria-hidden="true" />
                  </a>
                </div>

                <dl className="mt-10 grid grid-cols-2 gap-4 border-t border-[#DCD5C6] pt-6 sm:grid-cols-3">
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-[#5E6F66]">
                      Live Market Feed
                    </dt>
                    <dd className="mt-1 text-xs font-semibold text-[#12231C]">
                      NSE MCP · 1–3m delayed
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-[#5E6F66]">
                      Portfolio Mode
                    </dt>
                    <dd className="mt-1 text-xs font-semibold text-[#12231C]">
                      Paper-only · 20% / 35% caps
                    </dd>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-[#5E6F66]">
                      Languages
                    </dt>
                    <dd className="mt-1 text-xs font-semibold text-[#12231C]">
                      English &amp; हिन्दी
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="lg:col-span-6">
                <SignalCoreStage />
              </div>
            </div>
          </div>
        </section>

        {/* 2. FROM NOISE TO A REASONED VIEW */}
        <ProcessSequence />

        {/* 3. EVERY CLAIM HAS A TRAIL */}
        <EvidenceTrailSection />

        {/* 4. TEST THE THESIS. RESPECT THE RISK. */}
        <ShockAndPortfolioSection />
      </main>

      <LandingFooter />
    </div>
  );
}
