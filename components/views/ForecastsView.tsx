"use client";

import React from "react";
import { ArrowRight, CalendarClock, Info, TrendingUp } from "lucide-react";
import { AnalysisResult, Language } from "@/lib/types";

export function ForecastsView({
  analysis,
  isLoading,
  error,
  lang,
  onGoToResearch,
}: {
  analysis: AnalysisResult | null;
  isLoading?: boolean;
  error?: string | null;
  lang: Language;
  onGoToResearch: () => void;
}) {
  if (isLoading && !analysis) {
    return (
      <div className="space-y-4 animate-pulse motion-reduce:animate-none">
        <div className="h-48 rounded-xl border border-[#1B2230] bg-[#121722]" />
        <div className="h-32 rounded-xl border border-[#1B2230] bg-[#121722]" />
      </div>
    );
  }

  if (error && !analysis) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 p-6 text-xs text-[#F87171]"
      >
        {error}
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-8 text-center text-sm text-slate-400">
        {lang === "hi"
          ? "पूर्वानुमान उपलब्ध नहीं है। कृपया प्रदाता स्थिति जांचें।"
          : "No forecast available. Check provider status or load a symbol."}
      </div>
    );
  }

  const { forecast, forecastHistory, brierSummary, rollingReplay } = analysis;

  return (
    <div className="space-y-6">
      {/* Main Falsifiable Forecast */}
      <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
              <TrendingUp className="h-3.5 w-3.5" />
              Explicit & Falsifiable Forecast
            </span>
            <h2 className="text-lg font-semibold text-white">
              {lang === "hi" ? forecast.targetHi : forecast.target}
            </h2>
            <p className="text-xs text-slate-400">
              Benchmark: {forecast.benchmark} · Horizon: {forecast.horizon} ·
              Cutoff:{" "}
              <span className="font-mono tabular-nums">{forecast.cutoff}</span>
            </p>
            <p className="text-[11px] text-slate-400 font-mono">
              Engine: {analysis.engineMode} ({analysis.modelName ?? "deterministic"})
            </p>
          </div>

          <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] px-4 py-3 text-right font-mono tabular-nums">
            <div className="text-xs text-slate-400">Probability</div>
            <div className="text-2xl font-bold text-white">
              {forecast.probabilityPct}%{" "}
              <span className="text-sm font-normal text-slate-400">
                ±{forecast.uncertaintyBandPct}%
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-[#60A5FA]">
              Evidence: {forecast.evidenceStrength}
            </div>
          </div>
        </div>

        {/* Probability Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono tabular-nums text-slate-400">
            <span>0% (Underperform)</span>
            <span>50% (Neutral)</span>
            <span>100% (Outperform)</span>
          </div>
          <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#0E131D] border border-[#1B2230]">
            <div
              className="h-full bg-[#60A5FA] transition-all"
              style={{ width: `${forecast.probabilityPct}%` }}
            />
          </div>
        </div>

        {/* Supporting / Opposing Claim Links */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1B2230] bg-[#0E131D] px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap gap-4 font-mono tabular-nums">
            <span className="text-[#34D399]">
              Supporting Verified Claims: {forecast.supportingClaimIds.length}
            </span>
            <span className="text-[#F87171]">
              Opposing Verified Claims: {forecast.opposingClaimIds.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToResearch}
            className="inline-flex items-center gap-1 font-medium text-[#60A5FA] hover:underline"
          >
            <span>Inspect Cited Claims</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Limitations & What Would Change */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Data Limitations
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-300">
              {forecast.limitations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              What Would Change This Forecast
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-300">
              {forecast.whatWouldChange.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Snapshot History */}
      <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-[#60A5FA]" />
          <h3 className="text-sm font-semibold text-white">
            Logged Forecast Snapshots ({forecastHistory.length})
          </h3>
        </div>
        <div className="space-y-2">
          {forecastHistory.map((snap, idx) => (
            <div
              key={snap.id}
              className="flex flex-col gap-1 rounded-lg border border-[#1B2230] bg-[#0E131D] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="font-medium text-white">
                  #{idx + 1} · {snap.triggerLabel}
                </div>
                {snap.whyItChanged && (
                  <div className="mt-1 text-slate-300">
                    {lang === "hi" ? snap.whyItChangedHi : snap.whyItChanged}
                  </div>
                )}
              </div>
              <div className="font-mono tabular-nums text-right shrink-0">
                <span className="text-sm font-semibold text-[#60A5FA]">
                  {snap.probabilityPct}%
                </span>{" "}
                <span className="text-slate-400">
                  (±{snap.uncertaintyBandPct}%)
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Backend-Provided Brier Score Calibration Status */}
      <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            Calibration & Brier Score Status
          </h3>
          <span className="rounded border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-2 py-0.5 text-[11px] font-medium text-[#FBBF24]">
            {brierSummary?.calibrationStatus ?? "NOT_ENOUGH_OUTCOMES"} · N=
            {brierSummary?.sampleCount ?? 0}
          </span>
        </div>

        {brierSummary && brierSummary.brierScore !== null ? (
          <div className="grid gap-3 sm:grid-cols-3 font-mono tabular-nums">
            <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3">
              <div className="text-xs text-slate-400">Formula</div>
              <div className="mt-1 text-xs text-slate-200">
                BS = (1/N) × Σ(pᵢ − oᵢ)²
              </div>
            </div>
            <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3">
              <div className="text-xs text-slate-400">
                {brierSummary.isSyntheticSample
                  ? "Synthetic Demo Score (Not Live)"
                  : "Measured Brier Score"}
              </div>
              <div className="mt-1 text-lg font-bold text-[#FBBF24]">
                {brierSummary.brierScore}
              </div>
            </div>
            <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3">
              <div className="text-xs text-slate-400">50/50 Baseline</div>
              <div className="mt-1 text-lg font-bold text-slate-300">
                {brierSummary.baselineCoinFlipScore.toFixed(2)}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3.5 text-xs text-slate-300">
            {lang === "hi"
              ? "लाइव मोड में अभी कोई पूर्ण आउट-ऑफ-सैंपल परिणाम उपलब्ध नहीं हैं; कैलिब्रेशन लंबित है।"
              : "No completed out-of-sample outcome pairs available yet; calibration is pending."}
          </div>
        )}

        {brierSummary && (
          <p className="inline-flex items-start gap-2 text-xs text-slate-300">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />
            <span>
              {lang === "hi"
                ? brierSummary.interpretationHi
                : brierSummary.interpretation}
            </span>
          </p>
        )}

        {rollingReplay && (
          <div className="mt-2 rounded-lg border border-[#1B2230] bg-[#0E131D] p-3.5 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-white">
              <span>
                Price-Only Historical Replay ({rollingReplay.horizonBars}
                -session horizon; not live-pipeline calibration)
              </span>
              <span className="font-mono text-[11px] text-[#FBBF24]">
                {rollingReplay.calibrationStatus} · Windows=
                {rollingReplay.resolvedCount}
              </span>
            </div>
            <p className="text-slate-300">{rollingReplay.note}</p>
          </div>
        )}
      </div>
    </div>
  );
}
