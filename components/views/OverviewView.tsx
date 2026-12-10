"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSearch,
  FlaskConical,
  PieChart,
  RefreshCw,
  ShieldAlert,
  Square,
  TrendingUp,
  Volume2,
} from "lucide-react";
import {
  AnalysisResult,
  EntityProfile,
  Language,
  MarketRecordDTO,
  PortfolioResponseDTO,
} from "@/lib/types";
import { t } from "@/lib/i18n";
import { PriceSparkline } from "@/components/PriceSparkline";
import { VerificationBadge } from "@/components/StatusBadge";

export type NavTab =
  | "overview"
  | "research"
  | "forecasts"
  | "portfolio"
  | "shock-lab"
  | "methodology";

export function OverviewView({
  mode,
  symbolOrEntityId,
  demoEntity,
  marketRecord,
  marketError,
  analysis,
  analysisError,
  portfolio,
  isLoading,
  lang,
  onNavigate,
  onRetry,
}: {
  mode: "demo" | "live";
  symbolOrEntityId: string;
  demoEntity?: EntityProfile;
  marketRecord: MarketRecordDTO | null;
  marketError: string | null;
  analysis: AnalysisResult | null;
  analysisError: string | null;
  portfolio: PortfolioResponseDTO | null;
  isLoading: boolean;
  lang: Language;
  onNavigate: (tab: NavTab) => void;
  onRetry: () => void;
}) {
  const copy = t(lang);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [lang, symbolOrEntityId]);

  function handleReadAloud(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = lang === "hi" ? "hi-IN" : "en-IN";
    utterance.lang = targetLang;
    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(lang === "hi" ? "hi" : "en")
    );
    if (matchedVoice) utterance.voice = matchedVoice;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  const displayName =
    mode === "demo"
      ? (demoEntity?.displayName ?? symbolOrEntityId)
      : (marketRecord?.symbol ?? symbolOrEntityId);

  const sectorLabel =
    mode === "demo"
      ? lang === "hi"
        ? (demoEntity?.sectorHi ?? "सिंथेटिक डेमो")
        : (demoEntity?.sector ?? "Synthetic Demo")
      : lang === "hi"
        ? "लाइव NSE इक्विटी"
        : "Live NSE Equity";

  return (
    <div className="space-y-6">
      {/* Guided First-Time Investor / Judge Banner */}
      <div className="rounded-xl border border-[#FFB020]/30 bg-[#0D1318] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#FFB020]">
                {copy.inspectNextTitle}
              </span>
              {analysis?.engineMode && (
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    analysis.engineMode === "GEMINI_API_WITH_GUARD"
                      ? "border-[#6EE7D8]/40 bg-[#0E3B3A]/70 text-[#6EE7D8]"
                      : "border-[#FFB020]/40 bg-[#FFB020]/10 text-[#FFB020]"
                  }`}
                >
                  {analysis.engineMode}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-[#F2EBDD]/85">{copy.inspectNextBody}</p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("research")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFB020] px-3 py-2 text-xs font-semibold text-[#07090C] transition-colors hover:bg-[#FFB020]/90"
            >
              <FileSearch className="h-3.5 w-3.5" />
              <span>{copy.openResearch}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("shock-lab")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F2EBDD]/14 bg-[#07090C] px-3 py-2 text-xs font-medium text-[#F2EBDD]/85 transition-colors hover:border-[#FFB020]/50 hover:text-[#F2EBDD]"
            >
              <FlaskConical className="h-3.5 w-3.5 text-[#FFB020]" />
              <span>{copy.openShockLab}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Explicit SNAPSHOT_CACHED Banner when live NSE MCP fell back to last-good real snapshot */}
      {marketRecord?.dataDelayStatus === "SNAPSHOT_CACHED" && (
        <div
          role="status"
          className="rounded-xl border border-[#FFB020]/40 bg-[#FFB020]/10 p-3.5 text-xs text-[#FFB020] flex items-start gap-2.5"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <span className="font-semibold">SNAPSHOT_CACHED:</span>{" "}
            <span className="text-[#F2EBDD]/85">
              {marketRecord.staleReason ??
                `Showing last-good live NSE snapshot from ${marketRecord.retrievalTimestamp} (no synthetic data used).`}
            </span>
          </div>
        </div>
      )}

      {/* Explicit Live Provider / Analysis Error State (Never silently falls back to demo) */}
      {(marketError || analysisError) && (
        <div
          role="alert"
          className="rounded-xl border border-[#FF5A4E]/40 bg-[#FF5A4E]/10 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-xs text-[#F2EBDD]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF5A4E] mt-0.5" />
            <div>
              <div className="font-semibold text-[#FF5A4E]">
                {lang === "hi"
                  ? "डेटा या विश्लेषण लोड करने में त्रुटि"
                  : "Provider or Analysis Error (No synthetic fallback applied)"}
              </div>
              <p className="mt-1 text-[#F2EBDD]/85">
                {marketError || analysisError}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#FF5A4E]/40 bg-[#07090C] px-3 py-1.5 text-xs font-medium text-[#F2EBDD] transition-colors hover:bg-[#0D1318]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{copy.retry}</span>
          </button>
        </div>
      )}

      {/* Snapshot Grid */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Market Snapshot */}
        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-3 lg:col-span-2">
          {isLoading && !marketRecord ? (
            <div className="space-y-3 animate-pulse motion-reduce:animate-none">
              <div className="h-5 w-40 rounded bg-[#F2EBDD]/10" />
              <div className="h-32 w-full rounded bg-[#07090C]" />
            </div>
          ) : marketRecord && marketRecord.providerStatus === "OK" ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-[#F2EBDD]/60 font-mono">
                    {sectorLabel} · {marketRecord.exchange} ({marketRecord.currency})
                  </div>
                  <h2 className="font-serif text-xl font-normal tracking-tight text-[#F2EBDD]">
                    {displayName}
                  </h2>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-lg font-semibold text-[#F2EBDD]">
                    {marketRecord.lastPrice !== null
                      ? `₹${marketRecord.lastPrice.toFixed(2)}`
                      : "N/A"}
                  </div>
                  <div
                    className={`text-xs font-medium ${
                      (marketRecord.priceChangePct ?? 0) >= 0
                        ? "text-[#6EE7D8]"
                        : "text-[#FF5A4E]"
                    }`}
                  >
                    {marketRecord.priceChangePct !== null
                      ? `${marketRecord.priceChangePct >= 0 ? "+" : ""}${marketRecord.priceChangePct.toFixed(1)}%`
                      : "N/A"}{" "}
                    · Vol{" "}
                    {marketRecord.volatility30dPct !== null
                      ? `${marketRecord.volatility30dPct.toFixed(1)}%`
                      : "N/A"}
                  </div>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#F2EBDD]/80">
                {mode === "demo"
                  ? lang === "hi"
                    ? demoEntity?.summaryHi
                    : demoEntity?.summary
                  : lang === "hi"
                    ? `${marketRecord.providerName} से प्राप्त शैक्षणिक डेटा (${marketRecord.freshnessDetail ?? marketRecord.dataDelayStatus})।`
                    : `Informational/educational market data from ${marketRecord.providerName}. ${marketRecord.freshnessDetail ?? (marketRecord.dataDelayStatus === "DELAYED_1_3M" ? copy.delayed1_3m : marketRecord.dataDelayStatus === "DELAYED_15M" ? copy.delayed15m : marketRecord.dataDelayStatus)}`}
              </p>

              <PriceSparkline
                series={marketRecord.priceSeries}
                entityName={displayName}
                isSynthetic={mode === "demo"}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#F2EBDD]/60 font-mono tabular-nums">
                <span>
                  Source: {marketRecord.sourceIdentifier} · Data:{" "}
                  {marketRecord.dataTimestamp.slice(0, 16).replace("T", " ")}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {copy.retrievedAt}:{" "}
                  {new Date(marketRecord.retrievalTimestamp).toLocaleTimeString()}
                </span>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-[#F2EBDD]/14 bg-[#07090C] p-6 text-center text-xs text-[#F2EBDD]/60">
              {marketError
                ? marketError
                : "Select a demo entity or load a valid NSE symbol."}
            </div>
          )}
        </div>

        {/* Forecast Probability Card */}
        <div className="flex flex-col justify-between rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-4">
          {analysis ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#F2EBDD]/60 font-mono">
                    <TrendingUp className="h-3.5 w-3.5 text-[#FFB020]" />
                    {lang === "hi" ? "4-सप्ताह पूर्वानुमान" : "4-Week Forecast"}
                  </span>
                  <span className="rounded border border-[#F2EBDD]/14 bg-[#07090C] px-2 py-0.5 text-[11px] font-mono font-medium text-[#F2EBDD]/80">
                    {analysis.forecast.evidenceStrength} Evidence
                  </span>
                </div>

                <div className="flex items-baseline gap-2 pt-1 font-mono tabular-nums">
                  <span className="text-3xl font-bold text-[#FFB020]">
                    {analysis.forecast.probabilityPct}%
                  </span>
                  <span className="text-sm text-[#F2EBDD]/60">
                    ±{analysis.forecast.uncertaintyBandPct}%
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#F2EBDD]/80">
                  {lang === "hi"
                    ? analysis.forecast.targetHi
                    : analysis.forecast.target}
                </p>
              </div>

              <div className="space-y-2 rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3 text-xs">
                <div className="flex items-center justify-between text-[#F2EBDD]/60">
                  <span>Verified Claims</span>
                  <span className="font-mono tabular-nums text-[#6EE7D8]">
                    {analysis.verifiedClaimsCount}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#F2EBDD]/60">
                  <span>Unverified Excluded</span>
                  <span className="font-mono tabular-nums text-[#FFB020]">
                    {analysis.unverifiedClaimsCount}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#F2EBDD]/60">
                  <span>Quarantined Threats</span>
                  <span className="font-mono tabular-nums text-[#FF5A4E]">
                    {analysis.quarantinedCount}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("forecasts")}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#F2EBDD]/14 bg-[#07090C] px-3 py-2 text-xs font-medium text-[#FFB020] transition-colors hover:border-[#FFB020]/50"
              >
                <span>
                  {lang === "hi"
                    ? "पूर्वानुमान और ब्रियर नोट्स देखें"
                    : "Inspect Forecast & Calibration"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          ) : isLoading ? (
            <div className="space-y-3 animate-pulse motion-reduce:animate-none py-4">
              <div className="h-4 w-28 rounded bg-[#F2EBDD]/10" />
              <div className="h-8 w-24 rounded bg-[#F2EBDD]/10" />
              <div className="h-20 w-full rounded bg-[#07090C]" />
            </div>
          ) : (
            <div className="text-xs text-[#F2EBDD]/60 py-8 text-center">
              Forecast unavailable until provider & analysis succeed.
            </div>
          )}
        </div>
      </div>

      {/* Latest Judge Thesis & Portfolio Headline Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
              {lang === "hi"
                ? "जज निष्कर्ष (सरल भाषा में)"
                : "Latest Judge Thesis (Plain Language)"}
            </h3>
            <div className="flex items-center gap-2">
              {analysis && (
                <button
                  type="button"
                  onClick={() =>
                    handleReadAloud(
                      lang === "hi"
                        ? analysis.plainSummaryHi
                        : analysis.plainSummary
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-[#F2EBDD]/14 bg-[#07090C] px-2 py-1 text-[11px] font-medium text-[#F2EBDD]/85 transition-colors hover:border-[#FFB020]/50 hover:text-[#F2EBDD]"
                  aria-label={
                    isSpeaking
                      ? lang === "hi"
                        ? "पढ़ना बंद करें"
                        : "Stop reading aloud"
                      : lang === "hi"
                        ? "सारांश सुनें"
                        : "Read summary aloud"
                  }
                >
                  {isSpeaking ? (
                    <Square className="h-3 w-3 text-[#FF5A4E]" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3 w-3 text-[#FFB020]" aria-hidden="true" />
                  )}
                  <span>
                    {isSpeaking
                      ? lang === "hi"
                        ? "रोकें"
                        : "Stop"
                      : lang === "hi"
                        ? "सुनें"
                        : "Read aloud"}
                  </span>
                </button>
              )}
              {analysis && <VerificationBadge status="Verified" lang={lang} />}
            </div>
          </div>
          {analysis ? (
            <>
              <p className="text-sm leading-relaxed text-[#F2EBDD]/85">
                {lang === "hi" ? analysis.plainSummaryHi : analysis.plainSummary}
              </p>
              {analysis.forecast.whyItChanged && (
                <div className="rounded-lg border border-[#FFB020]/30 bg-[#FFB020]/10 p-3 text-xs text-[#F2EBDD]/85">
                  <span className="font-semibold text-[#FFB020]">
                    Why it changed:{" "}
                  </span>
                  {lang === "hi"
                    ? analysis.forecast.whyItChangedHi
                    : analysis.forecast.whyItChanged}
                </div>
              )}
              <div className="text-xs text-[#F2EBDD]/60">
                Trigger:{" "}
                <span className="text-[#F2EBDD]/80">
                  {analysis.forecast.triggerLabel}
                </span>
              </div>
            </>
          ) : isLoading ? (
            <div className="space-y-2 animate-pulse motion-reduce:animate-none">
              <div className="h-4 w-full rounded bg-[#F2EBDD]/10" />
              <div className="h-4 w-5/6 rounded bg-[#F2EBDD]/10" />
            </div>
          ) : (
            <p className="text-xs text-[#F2EBDD]/60">No active thesis available.</p>
          )}
        </div>

        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-2 font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
              <PieChart className="h-4 w-4 text-[#6EE7D8]" />
              <span>
                {lang === "hi"
                  ? "पेपर पोर्टफोलियो और जोखिम सीमा"
                  : "Paper Portfolio & Risk Guardrails"}
              </span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("portfolio")}
              className="text-xs font-medium text-[#FFB020] hover:underline"
            >
              View Portfolio →
            </button>
          </div>
          {portfolio ? (
            <>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-2.5">
                  <div className="text-[#F2EBDD]/60">Position Cap</div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F2EBDD]">
                    {portfolio.policy.maxSinglePositionPct}% max
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#6EE7D8]">
                    <CheckCircle2 className="h-3 w-3" /> Enforced
                  </div>
                </div>
                <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-2.5">
                  <div className="text-[#F2EBDD]/60">Sector Cap</div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F2EBDD]">
                    {portfolio.policy.maxSectorExposurePct}% max
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#6EE7D8]">
                    <CheckCircle2 className="h-3 w-3" /> Enforced
                  </div>
                </div>
                <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-2.5">
                  <div className="text-[#F2EBDD]/60">Sharpe / Max DD</div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F2EBDD]">
                    {portfolio.measuredSeriesMetrics.available
                      ? `${portfolio.measuredSeriesMetrics.sharpeRatio ?? "N/A"} / -${portfolio.measuredSeriesMetrics.maxDrawdownPct?.toFixed(2)}%`
                      : "Unavailable"}
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#FFB020]">
                    <ShieldAlert className="h-3 w-3" /> Cap{" "}
                    {portfolio.policy.maxDrawdownLimitPct}%
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#F2EBDD]/60">
                {lang === "hi"
                  ? `केवल पेपर ट्रेडिंग (₹${portfolio.paperCapitalInr.toLocaleString("en-IN")} वर्चुअल पूंजी)। कोई वास्तविक ब्रोकरेज कनेक्शन नहीं।`
                  : `Educational paper portfolio only (₹${portfolio.paperCapitalInr.toLocaleString("en-IN")} virtual capital). Never connects to a brokerage.`}
              </p>
            </>
          ) : (
            <div className="text-xs text-[#F2EBDD]/60">
              Loading portfolio metrics from backend...
            </div>
          )}
        </div>
      </div>

      {/* Compact "How this answer was produced" Provenance Panel */}
      {analysis && (
        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F2EBDD]/12">
            <span className="font-semibold uppercase tracking-wider text-[#F2EBDD]/60 font-mono">
              {lang === "hi"
                ? "यह उत्तर कैसे तैयार किया गया"
                : "How this answer was produced"}
            </span>
            <span className="font-mono text-[11px] text-[#6EE7D8]">
              {analysis.agentExecution?.mode ?? analysis.engineMode} ·{" "}
              {analysis.agentExecution?.externalCallsCount ?? 0} LLM call(s)
            </span>
          </div>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-4 text-[#F2EBDD]/80 font-mono text-[11px]">
            <div>
              <span className="text-[#F2EBDD]/50 block font-sans">Provider</span>
              {marketRecord?.providerName ?? "N/A"}
            </div>
            <div>
              <span className="text-[#F2EBDD]/50 block font-sans">Delay / Mode</span>
              {marketRecord?.dataDelayStatus ?? analysis.datasetMode}
            </div>
            <div>
              <span className="text-[#F2EBDD]/50 block font-sans">Snapshot Cutoff</span>
              {analysis.datasetCutoff.slice(0, 16).replace("T", " ")}
            </div>
            <div>
              <span className="text-[#F2EBDD]/50 block font-sans">Calibration</span>
              {analysis.brierSummary?.calibrationStatus ?? "NOT_ENOUGH_OUTCOMES"}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
