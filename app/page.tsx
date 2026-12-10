import React from "react";
import dynamic from "next/dynamic";
import { LeftSideRail } from "@/components/landing/LeftSideRail";
import {
  CursorGlow,
  KineticBand,
  StatsStrip,
} from "@/components/landing/ExtraPolish";
import { PinnedProcess } from "@/components/landing/PinnedProcess";
import { MarqueeTicker } from "@/components/landing/RevealHeadline";
import { EvidenceTrailSection } from "@/components/landing/EvidenceTrailSection";
import { ShockAndPortfolioSection } from "@/components/landing/ShockAndPortfolioSection";
import { LandingFooter } from "@/components/landing/LandingFooter";

const ScrollHero = dynamic(
  () => import("@/components/landing/ScrollHero").then((m) => ({ default: m.ScrollHero })),
  { ssr: false }
);

export default function Home() {
  return (
    <div className="min-h-screen overflow-x-clip bg-[#07090C] text-[#F2EBDD] selection:bg-[#FFB020]/30 selection:text-[#F2EBDD]">
      <CursorGlow />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:border focus:border-[#FFB020] focus:bg-[#0D1318] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#F2EBDD]"
      >
        Skip to main content
      </a>

      <LeftSideRail />

      <main id="main-content" className="lg:pl-20">
        {/* 1. HERO / SCROLL-DRIVEN 3D SIGNAL CORE */}
        <ScrollHero />

        {/* KINETIC OUTLINED BAND + STATS STRIP */}
        <KineticBand />
        <StatsStrip />

        {/* 2. FROM NOISE TO A REASONED VIEW (PINNED 5-STEP SCROLL STORY) */}
        <PinnedProcess />

        {/* THIN INFINITE TICKER */}
        <MarqueeTicker />

        {/* 3. EVERY CLAIM HAS A TRAIL */}
        <EvidenceTrailSection />

        {/* 4. TEST THE THESIS. RESPECT THE RISK. */}
        <ShockAndPortfolioSection />
      </main>

      <LandingFooter />
    </div>
  );
}
