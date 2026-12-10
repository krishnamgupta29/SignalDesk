"use client";

import React from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Info,
  PieChart,
  RefreshCw,
  Shield,
} from "lucide-react";
import { Language, PortfolioResponseDTO } from "@/lib/types";

export function PortfolioView({
  portfolio,
  portfolioError,
  isLoading,
  shockAdjustmentPct,
  onShockAdjustmentChange,
  onRetry,
  lang,
}: {
  portfolio: PortfolioResponseDTO | null;
  portfolioError: string | null;
  isLoading: boolean;
  shockAdjustmentPct: number;
  onShockAdjustmentChange: (nextPct: number) => void;
  onRetry: () => void;
  lang: Language;
}) {
  if (portfolioError) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 p-5 flex items-center justify-between gap-4 text-xs"
      >
        <div className="flex items-start gap-2.5 text-slate-100">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#F87171] mt-0.5" />
          <div>
            <div className="font-semibold text-[#F87171]">
              Failed to load paper portfolio
            </div>
            <p className="mt-1 text-slate-200">{portfolioError}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#F87171]/40 bg-[#0E131D] px-3 py-1.5 font-medium text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  if (isLoading && !portfolio) {
    return (
      <div className="space-y-4 animate-pulse motion-reduce:animate-none">
        <div className="h-20 rounded-xl border border-[#1B2230] bg-[#121722]" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-24 rounded-xl border border-[#1B2230] bg-[#121722]" />
          <div className="h-24 rounded-xl border border-[#1B2230] bg-[#121722]" />
          <div className="h-24 rounded-xl border border-[#1B2230] bg-[#121722]" />
        </div>
        <div className="h-44 rounded-xl border border-[#1B2230] bg-[#121722]" />
      </div>
    );
  }

  if (!portfolio) {
    return (
      <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-8 text-center text-sm text-slate-400">
        Portfolio unavailable.
      </div>
    );
  }

  const { policy, measuredSeriesMetrics } = portfolio;

  return (
    <div className="space-y-6">
      {/* Paper-Only + Mode Banner */}
      <div className="rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-4 text-xs text-slate-100 flex items-start gap-3">
        <Shield className="h-4 w-4 shrink-0 text-[#FBBF24] mt-0.5" />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 font-semibold text-[#FBBF24]">
            <span>
              {lang === "hi"
                ? "केवल पेपर पोर्टफोलियो (शैक्षणिक सिमुलेशन)"
                : "PAPER PORTFOLIO ONLY · EDUCATIONAL SIMULATION"}
            </span>
            <span
              className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                portfolio.portfolioMode === "LIVE_PROVIDER"
                  ? "bg-[#60A5FA]/20 text-[#60A5FA]"
                  : "bg-[#FBBF24]/20 text-[#FBBF24]"
              }`}
            >
              {portfolio.portfolioMode === "LIVE_PROVIDER"
                ? `LIVE PROVIDER (${portfolio.providerName})`
                : "SYNTHETIC DEMO PORTFOLIO"}
            </span>
          </div>
          <p className="text-slate-200">
            {lang === "hi"
              ? `यह ₹${portfolio.paperCapitalInr.toLocaleString("en-IN")} का काल्पनिक पेपर पोर्टफोलियो है। कोई वास्तविक ब्रोकरेज कनेक्शन नहीं है।`
              : `Virtual ₹${portfolio.paperCapitalInr.toLocaleString("en-IN")} paper portfolio computed by POST /api/portfolio. No real money, no brokerage connection, and not investment advice.`}
          </p>
        </div>
      </div>

      {/* Risk Limits Summary */}
      <div className="grid gap-4 sm:grid-cols-3 font-mono tabular-nums">
        <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-4">
          <div className="text-xs text-slate-400">Single-Position Cap</div>
          <div className="mt-1 text-xl font-bold text-white">
            {policy.maxSinglePositionPct}% max
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Virtual Capital: ₹{portfolio.paperCapitalInr.toLocaleString("en-IN")}
          </div>
        </div>
        <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-4">
          <div className="text-xs text-slate-400">Sector Exposure Cap</div>
          <div className="mt-1 text-xl font-bold text-white">
            {policy.maxSectorExposurePct}% max
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Cash Buffer: {portfolio.cashPct}% (₹
            {portfolio.cashInr.toLocaleString("en-IN")})
          </div>
        </div>
        <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-4">
          <div className="text-xs text-slate-400">Max Drawdown Guardrail</div>
          <div className="mt-1 text-xl font-bold text-white">
            {policy.maxDrawdownLimitPct}% limit
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Risk-Free Proxy: {policy.riskFreeRateAnnualPct}% p.a.
          </div>
        </div>
      </div>

      {/* Cap Enforcement Tester + Rebalance Notes */}
      <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-semibold text-white">
              Test Shock Allocation Cap Enforcement
            </span>
            <p className="text-slate-400 mt-0.5">
              Requesting an extra weight on the selected position tests backend
              trimming at {policy.maxSinglePositionPct}%.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {[0, 5, 10].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => onShockAdjustmentChange(val)}
                className={`rounded-md border px-2.5 py-1 font-mono ${
                  shockAdjustmentPct === val
                    ? "border-[#60A5FA] bg-[#60A5FA]/15 text-[#60A5FA]"
                    : "border-[#1B2230] bg-[#0E131D] text-slate-300 hover:text-white"
                }`}
              >
                +{val}%
              </button>
            ))}
          </div>
        </div>

        {portfolio.rebalanceNotes.length > 0 && (
          <div className="rounded-lg border border-[#FBBF24]/35 bg-[#FBBF24]/10 p-3 text-[#FBBF24] space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5" />
              Backend Cap Enforcement Applied
            </div>
            {portfolio.rebalanceNotes.map((note) => (
              <div key={note} className="text-slate-200">
                • {note}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Measured Dated Series Metrics */}
      <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#34D399]" />
            <h3 className="text-sm font-semibold text-white">
              Dated Return Series, Sharpe & Drawdown
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-400">
            Periods: {measuredSeriesMetrics.periodsCount}
          </span>
        </div>

        {measuredSeriesMetrics.available ? (
          <>
            <div className="grid gap-3 sm:grid-cols-4 font-mono tabular-nums text-xs">
              <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3">
                <div className="text-slate-400">Portfolio Return</div>
                <div className="mt-1 text-base font-bold text-white">
                  {measuredSeriesMetrics.portfolioReturnPct}%{" "}
                  <span className="text-[11px] font-normal text-slate-400">
                    (Bench {measuredSeriesMetrics.benchmarkReturnPct}%)
                  </span>
                </div>
              </div>
              <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3">
                <div className="text-slate-400">Ann. Volatility</div>
                <div className="mt-1 text-base font-bold text-white">
                  {measuredSeriesMetrics.annualisedVolatilityPct}%
                </div>
              </div>
              <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3">
                <div className="text-slate-400">Sharpe Ratio</div>
                <div className="mt-1 text-base font-bold text-[#34D399]">
                  {measuredSeriesMetrics.sharpeRatio ?? "N/A"}
                </div>
              </div>
              <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3">
                <div className="text-slate-400">Max Drawdown</div>
                <div className="mt-1 text-base font-bold text-[#FBBF24]">
                  -{measuredSeriesMetrics.maxDrawdownPct?.toFixed(2)}%
                </div>
              </div>
            </div>
            <p className="text-[11px] font-mono text-slate-400">
              {measuredSeriesMetrics.formulaNote}
            </p>
          </>
        ) : (
          <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3.5 text-xs text-slate-300">
            Metrics unavailable:{" "}
            {measuredSeriesMetrics.unavailableReason ??
              "Insufficient aligned dated history."}
          </div>
        )}
      </div>

      {/* Positions Table & Sector Exposures */}
      <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <PieChart className="h-4 w-4 text-[#60A5FA]" />
          <h2 className="text-sm font-semibold text-white">
            Paper Holdings & Sector Exposures
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#1B2230] text-slate-400">
                <th className="py-2 pr-3 font-medium">Entity</th>
                <th className="py-2 pr-3 font-medium">Sector</th>
                <th className="py-2 pr-3 font-medium text-right">Weight</th>
                <th className="py-2 pr-3 font-medium text-right">
                  Paper Value
                </th>
                <th className="py-2 pr-3 font-medium text-right">Beta (Est.)</th>
                <th className="py-2 font-medium text-right">Cap Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1B2230] font-mono tabular-nums">
              {portfolio.positions.map((pos) => {
                const breaches =
                  pos.allocationPct > policy.maxSinglePositionPct;
                return (
                  <tr key={pos.entityId} className="text-slate-200">
                    <td className="py-2.5 pr-3 font-sans font-medium text-white">
                      {pos.displayName}
                    </td>
                    <td className="py-2.5 pr-3 font-sans text-slate-400">
                      {pos.sector}
                    </td>
                    <td className="py-2.5 pr-3 text-right">
                      {pos.allocationPct}%
                    </td>
                    <td className="py-2.5 pr-3 text-right">
                      ₹{pos.paperValueInr.toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 pr-3 text-right">
                      {pos.betaEstimate.toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right font-sans">
                      {breaches ? (
                        <span className="inline-flex items-center gap-1 text-[#F87171]">
                          <AlertTriangle className="h-3.5 w-3.5" /> Exceeds{" "}
                          {policy.maxSinglePositionPct}%
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#34D399]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Within Cap
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap gap-2 pt-1 text-xs">
          {portfolio.sectorExposures.map((sec) => (
            <span
              key={sec.sector}
              className={`rounded-md border px-2.5 py-1 font-mono tabular-nums ${
                sec.breachesCap
                  ? "border-[#F87171]/40 bg-[#F87171]/10 text-[#F87171]"
                  : "border-[#1B2230] bg-[#0E131D] text-slate-300"
              }`}
            >
              {sec.sector}: {sec.pct}%
            </span>
          ))}
        </div>
      </div>

      {/* Stress Scenarios */}
      <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white">
          Illustrative Stress-Test Scenarios (Drawdown Limit:{" "}
          {policy.maxDrawdownLimitPct}%)
        </h3>
        <div className="grid gap-3 md:grid-cols-3">
          {portfolio.stressScenarios.map((sc) => (
            <div
              key={sc.id}
              className={`rounded-lg border p-3.5 text-xs space-y-2 ${
                sc.breachesDrawdownLimit
                  ? "border-[#F87171]/40 bg-[#F87171]/10"
                  : "border-[#1B2230] bg-[#0E131D]"
              }`}
            >
              <div className="font-semibold text-white">
                {lang === "hi" ? sc.nameHi : sc.name}
              </div>
              <p className="text-slate-300">{sc.description}</p>
              <div className="flex items-center justify-between pt-1 font-mono tabular-nums">
                <span className="text-slate-400">Est. Drawdown</span>
                <span
                  className={
                    sc.breachesDrawdownLimit
                      ? "font-bold text-[#F87171]"
                      : "font-bold text-[#34D399]"
                  }
                >
                  -{sc.estimatedDrawdownPct}%
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                {sc.formulaNote}
              </div>
              <div className="pt-1">
                {sc.breachesDrawdownLimit ? (
                  <span className="inline-flex items-center gap-1 text-[#F87171] font-medium">
                    <AlertTriangle className="h-3.5 w-3.5" /> Breaches{" "}
                    {policy.maxDrawdownLimitPct}% Limit
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#34D399] font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Within{" "}
                    {policy.maxDrawdownLimitPct}% Limit
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Assumptions */}
      <div className="rounded-xl border border-[#1B2230] bg-[#121722] p-4 text-xs text-slate-300">
        <div className="font-semibold uppercase tracking-wider text-slate-400">
          Portfolio Assumptions & Disclosure
        </div>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          {portfolio.assumptions.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
