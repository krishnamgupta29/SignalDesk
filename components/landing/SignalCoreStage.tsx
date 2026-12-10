"use client";

import React from "react";
import dynamic from "next/dynamic";
import { SignalCoreFallback } from "./SignalCoreFallback";

const LazySignalCoreCanvas = dynamic(() => import("./SignalCoreCanvas"), {
  ssr: false,
  loading: () => <SignalCoreFallback />,
});

export function SignalCoreStage() {
  return (
    <div className="relative flex flex-col border border-[#DCD5C6] bg-[#FCFBF7]">
      <div className="flex items-center justify-between border-b border-[#E7E1D3] px-4 py-2.5 text-[11px] font-mono uppercase tracking-wider text-[#5E6F66]">
        <span>Signal Core · Illustrative Model</span>
        <span className="inline-flex items-center gap-1.5 text-[#146C43]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#146C43]" aria-hidden="true" />
          Evidence First
        </span>
      </div>
      <div className="relative flex h-[300px] w-full items-center justify-center px-4 py-2 sm:h-[360px]">
        <LazySignalCoreCanvas />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7E1D3] bg-[#F7F4ED]/70 px-4 py-2.5 text-[11px] text-[#3B4D44]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#C96A1B]" aria-hidden="true" />
            Untrusted / noisy input
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#146C43]" aria-hidden="true" />
            Verified evidence
          </span>
        </div>
        <span className="font-mono text-[10px] text-[#5E6F66]">
          NSE MCP · 1–3m delayed + EOD
        </span>
      </div>
    </div>
  );
}
