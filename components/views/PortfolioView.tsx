"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Shield,
} from "lucide-react";
import { Language, PortfolioResponseDTO } from "@/lib/types";
import { t } from "@/lib/i18n";

const SEGMENT_COLORS = [
  "#FFB020",
  "#6EE7D8",
  "rgba(242,235,221,0.65)",
  "rgba(255,90,78,0.75)",
  "rgba(110,231,216,0.55)",
  "rgba(255,176,32,0.55)",
];

function SafetyMeter({
  label,
  current,
  limit,
  unit,
  lang,
}: {
  label: string;
  current: number;
  limit: number;
  unit: string;
  lang: Language;
}) {
  const copy = t(lang);
  const ratio = limit > 0 ? Math.min(1, current / limit) : 1;
  const over = current > limit;
  const tone = over ? "#FF5A4E" : ratio > 0.8 ? "#FFB020" : "#6EE7D8";
  return (
    <div className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-4 space-y-2">
      <div className="text-sm text-[#F2EBDD]/75">{label}</div>
      <div className="font-mono text-lg tabular-nums text-[#F2EBDD]">
        {Math.round(current * 10) / 10}
        {unit}{" "}
        <span className="text-sm text-[#F2EBDD]/55">
          {copy.ofLabel} {limit}
          {unit}
        </span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full border border-[rgba(242,235,221,0.1)] bg-[#07090C]"
        role="meter"
        aria-valuenow={current}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-label={label}
      >
        <div
          className="h-full sd-bar-grow"
          style={{ width: `${ratio * 100}%`, background: tone }}
        />
      </div>
      <div
        className={`inline-flex items-center gap-1 text-sm ${
          over ? "text-[#FF5A4E]" : "text-[#6EE7D8]"
        }`}
      >
        {over ? (
          <>
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.scenarioBreach}
          </>
        ) : (
          <>
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.scenarioPass}
          </>
        )}
      </div>
    </div>
  );
}

function marketFallPct(
  scenarioId: string
): { kind: "market" | "single"; pct: number } {
  if (scenarioId.includes("ENTITY")) return { kind: "single", pct: 25 };
  if (scenarioId.includes("BENCH")) return { kind: "market", pct: 15 };
  return { kind: "market", pct: 25 };
}

export function PortfolioView({
  portfolio,
  portfolioError,
  isLoading,
  onRetry,
  lang,
}: {
  portfolio: PortfolioResponseDTO | null;
  portfolioError: string | null;
  isLoading: boolean;
  onRetry: () => void;
  lang: Language;
}) {
  const copy = t(lang);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  if (portfolioError) {
    return (
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-[14px] border border-[#FF5A4E]/40 bg-[#FF5A4E]/10 p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-2.5 text-[#F2EBDD]">
          <AlertTriangle
            className="mt-1 h-4 w-4 shrink-0 text-[#FF5A4E]"
            aria-hidden="true"
          />
          <div>
            <div className="font-semibold text-[#FF5A4E]">
              {lang === "hi"
                ? "पेपर पोर्टफोलियो लोड नहीं हुआ"
                : "Could not load the paper portfolio"}
            </div>
            <p className="mt-0.5 text-sm text-[#F2EBDD]/85">{portfolioError}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#FF5A4E]/40 bg-[#07090C] px-3 py-1.5 text-sm font-medium text-[#F2EBDD] hover:bg-[#0D1318]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.retry}</span>
        </button>
      </div>
    );
  }

  if (isLoading && !portfolio) {
    return (
      <div className="space-y-4 animate-pulse motion-reduce:animate-none">
        <div className="h-16 rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318]" />
        <div className="h-10 rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318]" />
        <div className="h-40 rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318]" />
      </div>
    );
  }

  if (!portfolio) {
    return (
      <div className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-8 text-center text-[#F2EBDD]/60">
        {lang === "hi" ? "पोर्टफोलियो अनुपलब्ध।" : "Portfolio unavailable."}
      </div>
    );
  }

  const { policy, measuredSeriesMetrics } = portfolio;
  const activePositions = portfolio.positions.filter((p) => p.allocationPct > 0);
  const maxStockPct = activePositions.reduce(
    (m, p) => Math.max(m, p.allocationPct),
    0
  );
  const maxSectorPct = portfolio.sectorExposures.reduce(
    (m, s) => Math.max(m, s.pct),
    0
  );
  const currentDrawdown = Math.abs(measuredSeriesMetrics.maxDrawdownPct ?? 0);

  return (
    <div className="space-y-6 text-base leading-relaxed">
      {/* Banner */}
      <div className="flex items-center gap-2.5 rounded-[14px] border border-[#FFB020]/40 bg-[#FFB020]/10 px-4 py-3 text-sm text-[#F2EBDD]">
        <Shield className="h-4 w-4 shrink-0 text-[#FFB020]" aria-hidden="true" />
        <span className="font-semibold text-[#FFB020]">
          {copy.portfolioBanner}
        </span>
        <span className="text-[#F2EBDD]/85">
          ₹{portfolio.paperCapitalInr.toLocaleString("en-IN")} ·{" "}
          {lang === "hi" ? "कोई असली पैसा नहीं" : "no real money"}
        </span>
      </div>

      {/* Stacked bar: holdings + cash — premium chart */}
      <section className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-5 space-y-4">
        <h2 className="font-display text-xl font-semibold tracking-tight text-[#F2EBDD] sd-fade-up">
          {copy.holdingsTitle}
        </h2>

        {/* Segmented bar */}
        <div
          className="relative flex h-10 w-full overflow-hidden rounded-2xl border border-[rgba(242,235,221,0.08)]"
          aria-hidden="true"
        >
          {activePositions.map((p, i) => (
            <div
              key={p.entityId}
              className="relative h-full transition-[width] duration-700 motion-reduce:transition-none"
              style={{
                width: `${p.allocationPct}%`,
                background: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
              }}
              title={`${p.displayName} ${p.allocationPct}%`}
            />
          ))}
          <div
            className="h-full transition-[width] duration-700 motion-reduce:transition-none"
            style={{
              width: `${portfolio.cashPct}%`,
              background: "rgba(242,235,221,0.08)",
            }}
            title={`${copy.cashLabel} ${portfolio.cashPct}%`}
          />
        </div>

        {/* Legend row */}
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {activePositions.map((p, i) => (
            <div key={p.entityId} className="flex items-center gap-2 min-w-0">
              <span
                className="inline-block h-3 w-3 rounded-sm shrink-0"
                style={{ background: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }}
                aria-hidden="true"
              />
              <span className="text-sm text-[#F2EBDD]/85 truncate">{p.displayName}</span>
              <span className="text-sm font-mono tabular-nums text-[#F2EBDD]/55">
                {p.allocationPct}%
              </span>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 rounded-sm shrink-0 border border-[rgba(242,235,221,0.2)]"
              style={{ background: "rgba(242,235,221,0.08)" }}
              aria-hidden="true"
            />
            <span className="text-sm text-[#F2EBDD]/55">{copy.cashLabel}</span>
            <span className="text-sm font-mono tabular-nums text-[#F2EBDD]/40">
              {portfolio.cashPct}%
            </span>
          </div>
        </div>

        {/* Donut-style value row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {activePositions.map((p, i) => (
            <div
              key={p.entityId}
              className="rounded-xl border border-[rgba(242,235,221,0.1)] bg-[#07090C] px-3 py-2.5 space-y-0.5"
              style={{ borderLeftColor: SEGMENT_COLORS[i % SEGMENT_COLORS.length], borderLeftWidth: 3 }}
            >
              <div className="text-xs text-[#F2EBDD]/55 truncate">{p.displayName}</div>
              <div className="font-mono text-base tabular-nums text-[#F2EBDD]">
                {p.allocationPct}%
              </div>
              <div className="text-xs text-[#F2EBDD]/45">
                ₹{p.paperValueInr.toLocaleString("en-IN")}
              </div>
            </div>
          ))}
          <div className="rounded-xl border border-[rgba(242,235,221,0.1)] bg-[#07090C] px-3 py-2.5 space-y-0.5"
            style={{ borderLeftColor: "rgba(242,235,221,0.25)", borderLeftWidth: 3 }}
          >
            <div className="text-xs text-[#F2EBDD]/55">{copy.cashLabel}</div>
            <div className="font-mono text-base tabular-nums text-[#F2EBDD]">
              {portfolio.cashPct}%
            </div>
            <div className="text-xs text-[#F2EBDD]/45">
              ₹{portfolio.cashInr.toLocaleString("en-IN")}
            </div>
          </div>
        </div>
      </section>

      {/* Simple positions table */}
      <section className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-5">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-[rgba(242,235,221,0.12)] text-sm text-[#F2EBDD]/60">
              <th scope="col" className="py-2 pr-3 font-medium">
                {copy.companyCol}
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                {copy.sectorCol}
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                {copy.weightCol}
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                <span className="sr-only">{copy.safetyLimitsTitle}</span>✓
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgba(242,235,221,0.08)]">
            {activePositions.map((pos) => (
              <tr key={pos.entityId} className="text-[#F2EBDD]/85">
                <td className="py-2.5 pr-3 font-medium text-[#F2EBDD]">
                  {pos.displayName}
                </td>
                <td className="py-2.5 pr-3 text-[#F2EBDD]/65">{pos.sector}</td>
                <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                  {pos.allocationPct}%
                </td>
                <td className="py-2.5 text-right">
                  {pos.allocationPct > policy.maxSinglePositionPct ? (
                    <AlertTriangle
                      className="ml-auto h-4 w-4 text-[#FF5A4E]"
                      aria-label={copy.scenarioBreach}
                    />
                  ) : (
                    <CheckCircle2
                      className="ml-auto h-4 w-4 text-[#6EE7D8]"
                      aria-label={copy.scenarioPass}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Safety limit meters */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold tracking-tight text-[#F2EBDD]">
          {copy.safetyLimitsTitle}
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <SafetyMeter
            label={copy.maxPerStock}
            current={maxStockPct}
            limit={policy.maxSinglePositionPct}
            unit="%"
            lang={lang}
          />
          <SafetyMeter
            label={copy.maxPerSector}
            current={maxSectorPct}
            limit={policy.maxSectorExposurePct}
            unit="%"
            lang={lang}
          />
          <SafetyMeter
            label={copy.lossLimit}
            current={currentDrawdown}
            limit={policy.maxDrawdownLimitPct}
            unit="%"
            lang={lang}
          />
        </div>
      </section>

      {/* What if the market falls? */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold tracking-tight text-[#F2EBDD]">
          {copy.scenariosTitle}
        </h2>
        <p className="text-sm text-[#F2EBDD]/65">{copy.breachExplainer}</p>
        <div className="grid gap-4 md:grid-cols-3">
          {portfolio.stressScenarios.map((sc, i) => {
            const shock = marketFallPct(sc.id);
            const fallPct = Math.abs(sc.estimatedPortfolioImpactPct);
            const opening =
              shock.kind === "market"
                ? lang === "hi"
                  ? `बाज़ार ${shock.pct}% गिरे`
                  : `Market falls ${shock.pct}%`
                : `${copy.scenarioSingleStock} ${shock.pct}%`;
            return (
              <div
                key={sc.id}
                className={[
                  "space-y-2 rounded-[14px] border p-4 sd-card-hover sd-fade-up",
                  `sd-stagger-${Math.min(i + 1, 5)}`,
                  sc.breachesDrawdownLimit
                    ? "border-[#FF5A4E]/40 bg-[#FF5A4E]/10"
                    : "border-[rgba(242,235,221,0.12)] bg-[#0D1318]",
                ].join(" ")}
              >
                <p className="text-base text-[#F2EBDD]">
                  {opening}{" "}
                  <ArrowGlyph />{" "}
                  {lang === "hi" ? "तो पोर्टफोलियो लगभग" : "portfolio would fall about"}{" "}
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      sc.breachesDrawdownLimit ? "text-[#FF5A4E]" : "text-[#6EE7D8]"
                    }`}
                  >
                    {fallPct.toFixed(1)}%
                  </span>
                  {lang === "hi" ? "गिर जाए" : ""}
                  .
                </p>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    sc.breachesDrawdownLimit
                      ? "border-[#FF5A4E]/45 bg-[#FF5A4E]/10 text-[#FF5A4E]"
                      : "border-[#6EE7D8]/40 bg-[#0E3B3A]/60 text-[#6EE7D8]"
                  }`}
                >
                  {sc.breachesDrawdownLimit
                    ? copy.scenarioBreach
                    : copy.scenarioPass}
                </span>
                <p className="text-xs text-[#F2EBDD]/55">{sc.formulaNote}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Collapsed advanced metrics */}
      <section className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318]">
        <button
          type="button"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((o) => !o)}
          className="flex w-full items-center justify-between px-5 py-4 text-left font-serif text-lg font-normal tracking-normal text-[#F2EBDD]"
        >
          <span>{copy.advancedMetrics}</span>
          {advancedOpen ? (
            <ChevronUp className="h-4 w-4 text-[#F2EBDD]/65" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#F2EBDD]/65" aria-hidden="true" />
          )}
        </button>
        {advancedOpen && (
          <div className="space-y-3 border-t border-[rgba(242,235,221,0.12)] px-5 py-4 text-sm">
            {measuredSeriesMetrics.available ? (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#F2EBDD]/75">{copy.sharpeOneLiner}</span>
                  <span className="font-mono tabular-nums text-[#6EE7D8]">
                    {measuredSeriesMetrics.sharpeRatio ?? "N/A"}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#F2EBDD]/75">{copy.volOneLiner}</span>
                  <span className="font-mono tabular-nums text-[#F2EBDD]">
                    {measuredSeriesMetrics.annualisedVolatilityPct}%
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#F2EBDD]/75">
                    {copy.drawdownOneLiner}
                  </span>
                  <span className="font-mono tabular-nums text-[#FFB020]">
                    -{measuredSeriesMetrics.maxDrawdownPct?.toFixed(2)}%
                  </span>
                </div>
                <p className="text-xs text-[#F2EBDD]/55">
                  {measuredSeriesMetrics.formulaNote}
                </p>
              </>
            ) : (
              <p className="text-[#F2EBDD]/65">{copy.metricsUnavailable}</p>
            )}
            {portfolio.rebalanceNotes.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-xs text-[#F2EBDD]/60">
                {portfolio.rebalanceNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function ArrowGlyph() {
  return (
    <span aria-hidden="true" className="text-[#F2EBDD]/50">
      →
    </span>
  );
}
