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
        className="rounded-xl border border-[#FF5A4E]/40 bg-[#FF5A4E]/10 p-5 flex items-center justify-between gap-4 text-xs"
      >
        <div className="flex items-start gap-2.5 text-[#F2EBDD]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF5A4E] mt-0.5" />
          <div>
            <div className="font-semibold text-[#FF5A4E]">
              Failed to load paper portfolio
            </div>
            <p className="mt-1 text-[#F2EBDD]/80">{portfolioError}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF5A4E]/40 bg-[#07090C] px-3 py-1.5 font-medium text-[#F2EBDD] hover:bg-[#0D1318]"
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
        <div className="h-20 rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318]" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-24 rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318]" />
          <div className="h-24 rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318]" />
          <div className="h-24 rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318]" />
        </div>
        <div className="h-44 rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318]" />
      </div>
    );
  }

  if (!portfolio) {
    return (
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-8 text-center text-sm text-[#F2EBDD]/60">
        Portfolio unavailable.
      </div>
    );
  }

  const { policy, measuredSeriesMetrics } = portfolio;

  return (
    <div className="space-y-6">
      {/* Paper-Only + Mode Banner */}
      <div className="rounded-xl border border-[#FFB020]/40 bg-[#FFB020]/10 p-4 text-xs text-[#F2EBDD] flex items-start gap-3">
        <Shield className="h-4 w-4 shrink-0 text-[#FFB020] mt-0.5" />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 font-semibold text-[#FFB020]">
            <span>
              {lang === "hi"
                ? "केवल पेपर पोर्टफोलियो (शैक्षणिक सिमुलेशन)"
                : "PAPER PORTFOLIO ONLY · EDUCATIONAL SIMULATION"}
            </span>
            <span
              className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                portfolio.portfolioMode === "LIVE_PROVIDER"
                  ? "bg-[#0E3B3A]/70 text-[#6EE7D8]"
                  : "bg-[#FFB020]/20 text-[#FFB020]"
              }`}
            >
              {portfolio.portfolioMode === "LIVE_PROVIDER"
                ? `LIVE PROVIDER (${portfolio.providerName})`
                : "SYNTHETIC DEMO PORTFOLIO"}
            </span>
          </div>
          <p className="text-[#F2EBDD]/85">
            {lang === "hi"
              ? `यह ₹${portfolio.paperCapitalInr.toLocaleString("en-IN")} का काल्पनिक पेपर पोर्टफोलियो है। कोई वास्तविक ब्रोकरेज कनेक्शन नहीं है।`
              : `Virtual ₹${portfolio.paperCapitalInr.toLocaleString("en-IN")} paper portfolio computed by POST /api/portfolio. No real money, no brokerage connection, and not investment advice.`}
          </p>
        </div>
      </div>

      {/* Risk Limits Summary */}
      <div className="grid gap-4 sm:grid-cols-3 font-mono tabular-nums">
        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4">
          <div className="text-xs text-[#F2EBDD]/60">Single-Position Cap</div>
          <div className="mt-1 text-xl font-bold text-[#F2EBDD]">
            {policy.maxSinglePositionPct}% max
          </div>
          <div className="mt-1 text-xs text-[#F2EBDD]/60">
            Virtual Capital: ₹{portfolio.paperCapitalInr.toLocaleString("en-IN")}
          </div>
        </div>
        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4">
          <div className="text-xs text-[#F2EBDD]/60">Sector Exposure Cap</div>
          <div className="mt-1 text-xl font-bold text-[#F2EBDD]">
            {policy.maxSectorExposurePct}% max
          </div>
          <div className="mt-1 text-xs text-[#F2EBDD]/60">
            Cash Buffer: {portfolio.cashPct}% (₹
            {portfolio.cashInr.toLocaleString("en-IN")})
          </div>
        </div>
        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4">
          <div className="text-xs text-[#F2EBDD]/60">Max Drawdown Guardrail</div>
          <div className="mt-1 text-xl font-bold text-[#F2EBDD]">
            {policy.maxDrawdownLimitPct}% limit
          </div>
          <div className="mt-1 text-xs text-[#F2EBDD]/60">
            Risk-Free Proxy: {policy.riskFreeRateAnnualPct}% p.a.
          </div>
        </div>
      </div>

      {/* Cap Enforcement Tester + Rebalance Notes */}
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
              Test Shock Allocation Cap Enforcement
            </span>
            <p className="text-[#F2EBDD]/60 mt-0.5">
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
                className={`rounded-md border px-2.5 py-1 font-mono transition-colors ${
                  shockAdjustmentPct === val
                    ? "border-[#FFB020] bg-[#FFB020]/15 text-[#FFB020]"
                    : "border-[#F2EBDD]/14 bg-[#07090C] text-[#F2EBDD]/80 hover:text-[#F2EBDD]"
                }`}
              >
                +{val}%
              </button>
            ))}
          </div>
        </div>

        {portfolio.rebalanceNotes.length > 0 && (
          <div className="rounded-lg border border-[#FFB020]/35 bg-[#FFB020]/10 p-3 text-[#FFB020] space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5" />
              Backend Cap Enforcement Applied
            </div>
            {portfolio.rebalanceNotes.map((note) => (
              <div key={note} className="text-[#F2EBDD]/85">
                • {note}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Measured Dated Series Metrics */}
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#6EE7D8]" />
            <h3 className="font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
              Dated Return Series, Sharpe & Drawdown
            </h3>
          </div>
          <span className="text-xs font-mono text-[#F2EBDD]/60">
            Periods: {measuredSeriesMetrics.periodsCount}
          </span>
        </div>

        {measuredSeriesMetrics.available ? (
          <>
            <div className="grid gap-3 sm:grid-cols-4 font-mono tabular-nums text-xs">
              <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3">
                <div className="text-[#F2EBDD]/60">Portfolio Return</div>
                <div className="mt-1 text-base font-bold text-[#F2EBDD]">
                  {measuredSeriesMetrics.portfolioReturnPct}%{" "}
                  <span className="text-[11px] font-normal text-[#F2EBDD]/60">
                    (Bench {measuredSeriesMetrics.benchmarkReturnPct}%)
                  </span>
                </div>
              </div>
              <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3">
                <div className="text-[#F2EBDD]/60">Ann. Volatility</div>
                <div className="mt-1 text-base font-bold text-[#F2EBDD]">
                  {measuredSeriesMetrics.annualisedVolatilityPct}%
                </div>
              </div>
              <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3">
                <div className="text-[#F2EBDD]/60">Sharpe Ratio</div>
                <div className="mt-1 text-base font-bold text-[#6EE7D8]">
                  {measuredSeriesMetrics.sharpeRatio ?? "N/A"}
                </div>
              </div>
              <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3">
                <div className="text-[#F2EBDD]/60">Max Drawdown</div>
                <div className="mt-1 text-base font-bold text-[#FFB020]">
                  -{measuredSeriesMetrics.maxDrawdownPct?.toFixed(2)}%
                </div>
              </div>
            </div>
            <p className="text-[11px] font-mono text-[#F2EBDD]/60">
              {measuredSeriesMetrics.formulaNote}
            </p>
          </>
        ) : (
          <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3.5 text-xs text-[#F2EBDD]/80">
            Metrics unavailable:{" "}
            {measuredSeriesMetrics.unavailableReason ??
              "Insufficient aligned dated history."}
          </div>
        )}
      </div>

      {/* Positions Table & Sector Exposures */}
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <PieChart className="h-4 w-4 text-[#FFB020]" />
          <h2 className="font-serif text-lg font-normal tracking-tight text-[#F2EBDD]">
            Paper Holdings & Sector Exposures
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#F2EBDD]/12 text-[#F2EBDD]/60">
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
            <tbody className="divide-y divide-[#F2EBDD]/10 font-mono tabular-nums">
              {portfolio.positions.map((pos) => {
                const breaches =
                  pos.allocationPct > policy.maxSinglePositionPct;
                return (
                  <tr key={pos.entityId} className="text-[#F2EBDD]/85">
                    <td className="py-2.5 pr-3 font-sans font-medium text-[#F2EBDD]">
                      {pos.displayName}
                    </td>
                    <td className="py-2.5 pr-3 font-sans text-[#F2EBDD]/60">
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
                        <span className="inline-flex items-center gap-1 text-[#FF5A4E]">
                          <AlertTriangle className="h-3.5 w-3.5" /> Exceeds{" "}
                          {policy.maxSinglePositionPct}%
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#6EE7D8]">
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

        <div className="space-y-2 pt-2">
          {portfolio.sectorExposures.map((sec) => (
            <div key={sec.sector} className="space-y-1 text-xs">
              <div className="flex items-center justify-between font-mono tabular-nums">
                <span className="text-[#F2EBDD]/80">{sec.sector}</span>
                <span
                  className={
                    sec.breachesCap ? "text-[#FF5A4E]" : "text-[#6EE7D8]"
                  }
                >
                  {sec.pct}% / {policy.maxSectorExposurePct}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#07090C] border border-[#F2EBDD]/10">
                <div
                  className={`h-full transition-[width] duration-500 motion-reduce:transition-none ${
                    sec.breachesCap ? "bg-[#FF5A4E]" : "bg-[#FFB020]"
                  }`}
                  style={{
                    width: `${Math.min(100, (sec.pct / policy.maxSectorExposurePct) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Stress Scenarios */}
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-5 space-y-3">
        <h3 className="font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
          Illustrative Stress-Test Scenarios (Drawdown Limit:{" "}
          {policy.maxDrawdownLimitPct}%)
        </h3>
        <div className="grid gap-3 md:grid-cols-3">
          {portfolio.stressScenarios.map((sc) => (
            <div
              key={sc.id}
              className={`rounded-lg border p-3.5 text-xs space-y-2 ${
                sc.breachesDrawdownLimit
                  ? "border-[#FF5A4E]/40 bg-[#FF5A4E]/10"
                  : "border-[#F2EBDD]/12 bg-[#07090C]"
              }`}
            >
              <div className="font-semibold text-[#F2EBDD]">
                {lang === "hi" ? sc.nameHi : sc.name}
              </div>
              <p className="text-[#F2EBDD]/75">{sc.description}</p>
              <div className="flex items-center justify-between pt-1 font-mono tabular-nums">
                <span className="text-[#F2EBDD]/60">Est. Drawdown</span>
                <span
                  className={
                    sc.breachesDrawdownLimit
                      ? "font-bold text-[#FF5A4E]"
                      : "font-bold text-[#6EE7D8]"
                  }
                >
                  -{sc.estimatedDrawdownPct}%
                </span>
              </div>
              <div className="text-[11px] font-mono text-[#F2EBDD]/60">
                {sc.formulaNote}
              </div>
              <div className="pt-1">
                {sc.breachesDrawdownLimit ? (
                  <span className="inline-flex items-center gap-1 text-[#FF5A4E] font-medium">
                    <AlertTriangle className="h-3.5 w-3.5" /> Breaches{" "}
                    {policy.maxDrawdownLimitPct}% Limit
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#6EE7D8] font-medium">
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
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 text-xs text-[#F2EBDD]/80">
        <div className="font-mono font-semibold uppercase tracking-wider text-[#F2EBDD]/60">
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
