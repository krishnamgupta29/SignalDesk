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
        <div className="h-48 rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318]" />
        <div className="h-32 rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318]" />
      </div>
    );
  }

  if (error && !analysis) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[#FF5A4E]/40 bg-[#FF5A4E]/10 p-6 text-xs text-[#FF5A4E]"
      >
        {error}
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-8 text-center text-sm text-[#F2EBDD]/60">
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
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#FFB020]">
              <TrendingUp className="h-3.5 w-3.5" />
              Explicit & Falsifiable Forecast
            </span>
            <h2 className="font-serif text-xl font-normal tracking-tight text-[#F2EBDD]">
              {lang === "hi" ? forecast.targetHi : forecast.target}
            </h2>
            <p className="text-xs text-[#F2EBDD]/60">
              Benchmark: {forecast.benchmark} · Horizon: {forecast.horizon} ·
              Cutoff:{" "}
              <span className="font-mono tabular-nums">{forecast.cutoff}</span>
            </p>
            <p className="text-[11px] text-[#F2EBDD]/60 font-mono">
              Engine: {analysis.engineMode} ({analysis.modelName ?? "deterministic"})
            </p>
          </div>

          <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] px-4 py-3 text-right font-mono tabular-nums">
            <div className="text-xs text-[#F2EBDD]/60">Probability</div>
            <div className="text-2xl font-bold text-[#FFB020]">
              {forecast.probabilityPct}%{" "}
              <span className="text-sm font-normal text-[#F2EBDD]/60">
                ±{forecast.uncertaintyBandPct}%
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-[#6EE7D8]">
              Evidence: {forecast.evidenceStrength}
            </div>
          </div>
        </div>

        {/* Probability Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono tabular-nums text-[#F2EBDD]/60">
            <span>0% (Underperform)</span>
            <span>50% (Neutral)</span>
            <span>100% (Outperform)</span>
          </div>
          <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#07090C] border border-[#F2EBDD]/14">
            <div
              className="h-full bg-[#FFB020] transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${forecast.probabilityPct}%` }}
            />
          </div>
        </div>

        {/* Supporting / Opposing Claim Links */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap gap-4 font-mono tabular-nums">
            <span className="text-[#6EE7D8]">
              Supporting Verified Claims: {forecast.supportingClaimIds.length}
            </span>
            <span className="text-[#FF5A4E]">
              Opposing Verified Claims: {forecast.opposingClaimIds.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToResearch}
            className="inline-flex items-center gap-1 font-medium text-[#FFB020] hover:underline"
          >
            <span>Inspect Cited Claims</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Limitations & What Would Change */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3.5">
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F2EBDD]/60">
              Data Limitations
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#F2EBDD]/80">
              {forecast.limitations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3.5">
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F2EBDD]/60">
              What Would Change This Forecast
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#F2EBDD]/80">
              {forecast.whatWouldChange.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Snapshot History */}
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-[#FFB020]" />
          <h3 className="font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
            Logged Forecast Snapshots ({forecastHistory.length})
          </h3>
        </div>
        <div className="space-y-2">
          {forecastHistory.map((snap, idx) => (
            <div
              key={snap.id}
              className="flex flex-col gap-1 rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="font-medium text-[#F2EBDD]">
                  #{idx + 1} · {snap.triggerLabel}
                </div>
                {snap.whyItChanged && (
                  <div className="mt-1 text-[#F2EBDD]/80">
                    {lang === "hi" ? snap.whyItChangedHi : snap.whyItChanged}
                  </div>
                )}
              </div>
              <div className="font-mono tabular-nums text-right shrink-0">
                <span className="text-sm font-semibold text-[#FFB020]">
                  {snap.probabilityPct}%
                </span>{" "}
                <span className="text-[#F2EBDD]/60">
                  (±{snap.uncertaintyBandPct}%)
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Backend-Provided Brier Score Calibration Status */}
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
            Calibration & Brier Score Status
          </h3>
          <span className="rounded border border-[#FFB020]/40 bg-[#FFB020]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#FFB020]">
            {brierSummary?.calibrationStatus ?? "NOT_ENOUGH_OUTCOMES"} · N=
            {brierSummary?.sampleCount ?? 0}
          </span>
        </div>

        {brierSummary && brierSummary.brierScore !== null ? (
          <div className="grid gap-3 sm:grid-cols-3 font-mono tabular-nums">
            <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3">
              <div className="text-xs text-[#F2EBDD]/60">Formula</div>
              <div className="mt-1 text-xs text-[#F2EBDD]/85">
                BS = (1/N) × Σ(pᵢ − oᵢ)²
              </div>
            </div>
            <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3">
              <div className="text-xs text-[#F2EBDD]/60">
                {brierSummary.isSyntheticSample
                  ? "Synthetic Demo Score (Not Live)"
                  : "Measured Brier Score"}
              </div>
              <div className="mt-1 text-lg font-bold text-[#FFB020]">
                {brierSummary.brierScore}
              </div>
            </div>
            <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3">
              <div className="text-xs text-[#F2EBDD]/60">50/50 Baseline</div>
              <div className="mt-1 text-lg font-bold text-[#F2EBDD]/80">
                {brierSummary.baselineCoinFlipScore.toFixed(2)}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3.5 text-xs text-[#F2EBDD]/80">
            {lang === "hi"
              ? "लाइव मोड में अभी कोई पूर्ण आउट-ऑफ-सैंपल परिणाम उपलब्ध नहीं हैं; कैलिब्रेशन लंबित है।"
              : "No completed out-of-sample outcome pairs available yet; calibration is pending."}
          </div>
        )}

        {brierSummary && (
          <p className="inline-flex items-start gap-2 text-xs text-[#F2EBDD]/80">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFB020]" />
            <span>
              {lang === "hi"
                ? brierSummary.interpretationHi
                : brierSummary.interpretation}
            </span>
          </p>
        )}

        {rollingReplay && (
          <div className="mt-2 rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3.5 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#F2EBDD]">
              <span>
                Price-Only Historical Replay ({rollingReplay.horizonBars}
                -session horizon; not live-pipeline calibration)
              </span>
              <span className="font-mono text-[11px] text-[#FFB020]">
                {rollingReplay.calibrationStatus} · Windows=
                {rollingReplay.resolvedCount}
              </span>
            </div>
            <p className="text-[#F2EBDD]/80">{rollingReplay.note}</p>
          </div>
        )}
      </div>
    </div>
  );
}
