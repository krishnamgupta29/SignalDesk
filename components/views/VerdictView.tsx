"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  FileSearch,
  FlaskConical,
  PieChart,
  RefreshCw,
  Square,
  Volume2,
} from "lucide-react";
import {
  AnalysisResult,
  EntityProfile,
  ForecastSnapshot,
  Language,
  MarketRecordDTO,
  PricePoint,
  StructuredClaim,
} from "@/lib/types";
import { t, toPlainLabel } from "@/lib/i18n";
import { PriceSparkline } from "@/components/PriceSparkline";
import { ProbabilityGauge } from "@/components/ProbabilityGauge";

export type NavTab = "overview" | "research" | "portfolio" | "shock-lab";

function hasLargeSingleDayJump(series: PricePoint[] | undefined): boolean {
  if (!series || series.length < 2) return false;
  for (let i = 1; i < series.length; i++) {
    const prev = series[i - 1].close;
    const curr = series[i].close;
    if (prev > 0 && Math.abs(curr - prev) / prev > 0.12) {
      return true;
    }
  }
  return false;
}

function selectMixedTopClaims(claims: StructuredClaim[]): StructuredClaim[] {
  const verified = claims.filter((c) => c.verificationStatus === "Verified");
  const pool = verified.length > 0 ? verified : claims;
  const bulls = pool.filter((c) => c.role === "bull");
  const bears = pool.filter((c) => c.role === "bear");
  const picked: StructuredClaim[] = [];
  let bi = 0;
  let ri = 0;
  while (picked.length < 3 && (bi < bulls.length || ri < bears.length)) {
    if (bi < bulls.length) picked.push(bulls[bi++]);
    if (picked.length < 3 && ri < bears.length) picked.push(bears[ri++]);
  }
  return picked;
}

function dedupeSnapshots(history: ForecastSnapshot[]): ForecastSnapshot[] {
  const seen = new Set<string>();
  const out: ForecastSnapshot[] = [];
  for (const snap of history) {
    const key = `${snap.probabilityPct}|${snap.uncertaintyBandPct}|${snap.triggerLabel}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(snap);
    }
  }
  return out;
}

export function VerdictView({
  mode,
  symbolOrEntityId,
  demoEntity,
  marketRecord,
  marketError,
  analysis,
  analysisError,
  isLoading,
  lang,
  onNavigate,
  onSelectClaim,
  onRetry,
}: {
  mode: "demo" | "live";
  symbolOrEntityId: string;
  demoEntity?: EntityProfile;
  marketRecord: MarketRecordDTO | null;
  marketError: string | null;
  analysis: AnalysisResult | null;
  analysisError: string | null;
  isLoading: boolean;
  lang: Language;
  onNavigate: (tab: NavTab) => void;
  onSelectClaim: (claim: StructuredClaim) => void;
  onRetry: () => void;
}) {
  const copy = t(lang);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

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
    utterance.lang = lang === "hi" ? "hi-IN" : "en-IN";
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

  const largeJump = useMemo(
    () => hasLargeSingleDayJump(marketRecord?.priceSeries),
    [marketRecord?.priceSeries]
  );

  const topClaims = useMemo(
    () => (analysis ? selectMixedTopClaims(analysis.claims) : []),
    [analysis]
  );

  const dedupedHistory = useMemo(
    () => (analysis ? dedupeSnapshots(analysis.forecastHistory) : []),
    [analysis]
  );

  const unavailableSources = useMemo(
    () =>
      (analysis?.sourceCoverage ?? []).filter(
        (s) => s.status === "UNAVAILABLE" || s.status === "NOT_CONFIGURED"
      ),
    [analysis?.sourceCoverage]
  );

  const likelihoodPhrase = (() => {
    const p = analysis?.forecast.probabilityPct ?? 50;
    if (lang === "hi") {
      if (p < 45) return "कम संभावना है कि यह";
      if (p <= 55) return "लगभग बराबर संभावना है कि यह";
      return "अधिक संभावना है कि यह";
    }
    if (p < 45) return "less likely than";
    if (p <= 55) return "about as likely as";
    return "more likely than";
  })();

  const updatedTime = marketRecord?.retrievalTimestamp
    ? new Date(marketRecord.retrievalTimestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "--:--";

  const dataLabel =
    mode === "demo"
      ? copy.demoMode
      : marketRecord?.dataDelayStatus
        ? toPlainLabel(marketRecord.dataDelayStatus, lang)
        : copy.delayed1_3m;

  return (
    <div className="space-y-6 text-base leading-relaxed">
      {/* Error State (No silent demo fallback) */}
      {(marketError || analysisError) && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-[14px] border border-[#FF5A4E]/40 bg-[#FF5A4E]/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-base text-[#F2EBDD]">
            <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-[#FF5A4E]" />
            <div>
              <div className="font-semibold text-[#FF5A4E]">
                {lang === "hi"
                  ? "डेटा लोड करने में समस्या"
                  : "Could not load live market data"}
              </div>
              <p className="mt-0.5 text-sm text-[#F2EBDD]/85">
                {marketError || analysisError}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#FF5A4E]/40 bg-[#07090C] px-3 py-1.5 text-sm font-medium text-[#F2EBDD] hover:bg-[#0D1318]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{copy.retry}</span>
          </button>
        </div>
      )}

      {/* 1. Company + Price + Day Change + Small Sparkline */}
      <section className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-5 space-y-4">
        {isLoading && !marketRecord ? (
          <div className="space-y-3 animate-pulse motion-reduce:animate-none">
            <div className="h-7 w-48 rounded bg-[#F2EBDD]/10" />
            <div className="h-28 w-full rounded bg-[#07090C]" />
          </div>
        ) : marketRecord && marketRecord.providerStatus === "OK" ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#F2EBDD] sd-fade-up">
                  {displayName}
                </h1>
                <p className="text-sm text-[#F2EBDD]/60 sd-fade-up sd-stagger-1">
                  {marketRecord.exchange} · {marketRecord.currency}
                </p>
              </div>
              <div className="text-right font-mono tabular-nums sd-fade-up sd-stagger-2">
                <div className="text-2xl font-semibold text-[#F2EBDD]">
                  {marketRecord.lastPrice !== null
                    ? `₹${marketRecord.lastPrice.toFixed(2)}`
                    : "N/A"}
                </div>
                <div
                  className={`text-sm font-medium ${
                    (marketRecord.priceChangePct ?? 0) >= 0
                      ? "text-[#6EE7D8]"
                      : "text-[#FF5A4E]"
                  }`}
                >
                  {marketRecord.priceChangePct !== null
                    ? `${marketRecord.priceChangePct >= 0 ? "+" : ""}${marketRecord.priceChangePct.toFixed(1)}%`
                    : "N/A"}
                </div>
              </div>
            </div>

            <PriceSparkline
              series={marketRecord.priceSeries}
              entityName={displayName}
              isSynthetic={mode === "demo"}
            />

            {largeJump && (
              <p className="text-sm text-[#FFB020]">{copy.corporateActionNote}</p>
            )}
          </>
        ) : (
          <div className="py-6 text-center text-base text-[#F2EBDD]/60">
            {marketError ?? "Enter an NSE symbol above and press Go."}
          </div>
        )}
      </section>

      {/* 2. Big Forecast Sentence + Gauge */}
      <section className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-5">
        {analysis ? (
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2 md:max-w-xl">
              <h2 className="font-display text-2xl font-semibold leading-snug tracking-tight text-[#F2EBDD] sd-fade-up">
                {lang === "hi" ? (
                  <>
                    अगले 4 सप्ताह में {displayName} के{" "}
                    <span className="text-[#FFB020]">{likelihoodPhrase}</span>{" "}
                    {analysis.forecast.benchmark} से बेहतर प्रदर्शन करने की।
                  </>
                ) : (
                  <>
                    {displayName} is{" "}
                    <span className="text-[#FFB020]">{likelihoodPhrase}</span>{" "}
                    {analysis.forecast.benchmark} to outperform over the next 4
                    weeks.
                  </>
                )}
              </h2>
              <p className="text-base text-[#F2EBDD]/80 sd-fade-up sd-stagger-1">
                {lang === "hi" ? analysis.plainSummaryHi : analysis.plainSummary}
              </p>
            </div>

            <div className="shrink-0">
              <ProbabilityGauge
                probabilityPct={analysis.forecast.probabilityPct}
                uncertaintyBandPct={analysis.forecast.uncertaintyBandPct}
                evidenceStrength={analysis.forecast.evidenceStrength}
                lang={lang}
              />
            </div>
          </div>
        ) : isLoading ? (
          <div className="space-y-3 animate-pulse motion-reduce:animate-none">
            <div className="h-7 w-3/4 rounded bg-[#F2EBDD]/10" />
            <div className="h-5 w-1/2 rounded bg-[#F2EBDD]/10" />
          </div>
        ) : (
          <p className="text-base text-[#F2EBDD]/60">
            {lang === "hi"
              ? "निष्कर्ष अभी उपलब्ध नहीं है।"
              : "Verdict unavailable until market data loads."}
          </p>
        )}
      </section>

      {/* 3 & 4. Why (3 bullets) + What could change this (2 bullets) */}
      {analysis && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-5 space-y-3 sd-card-hover">
            <h3 className="font-display text-lg font-semibold tracking-tight text-[#F2EBDD]">
              {copy.whyTitle}
            </h3>
            {topClaims.length === 0 ? (
              <p className="text-base text-[#F2EBDD]/65">
                {lang === "hi"
                  ? "इस कंपनी के लिए अभी कोई सत्यापित दावा नहीं मिला।"
                  : "No verified claims found in admitted sources yet."}
              </p>
            ) : (
              <ul className="space-y-3">
                {topClaims.map((claim) => (
                  <li
                    key={claim.id}
                    className="flex flex-col gap-1.5 rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#07090C] p-3.5"
                  >
                    <p className="text-base text-[#F2EBDD]/90">
                      {claim.claimText}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-medium ${
                          claim.role === "bull"
                            ? "text-[#6EE7D8]"
                            : "text-[#FF5A4E]"
                        }`}
                      >
                        {claim.role === "bull" ? "Positive signal" : "Risk note"}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectClaim(claim)}
                        className="rounded-full border border-[rgba(242,235,221,0.16)] bg-[#0D1318] px-2.5 py-0.5 text-xs text-[#FFB020] hover:border-[#FFB020]"
                      >
                        {claim.documentOrigin ??
                          claim.documentTitle ??
                          claim.topic}
                        {claim.sourceTimestamp
                          ? ` · ${claim.sourceTimestamp.slice(0, 10)}`
                          : ""}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-5 space-y-3 sd-card-hover">
            <h3 className="font-display text-lg font-semibold tracking-tight text-[#F2EBDD]">
              {copy.whatCouldChangeTitle}
            </h3>
            <ul className="space-y-2.5">
              {analysis.forecast.whatWouldChange.slice(0, 2).map((item) => (
                <li
                  key={item}
                  className="rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#07090C] p-3.5 text-base text-[#F2EBDD]/85"
                >
                  {item}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {/* 5. Trust strip */}
      {analysis && (
        <div className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318] px-4 py-3 text-sm text-[#F2EBDD]/75">
          {analysis.verifiedClaimsCount} claims verified ·{" "}
          {analysis.quarantinedCount} blocked · {dataLabel} ·{" "}
          {copy.retrievedAt} {updatedTime}
        </div>
      )}

      {/* 6. Action buttons + Read aloud */}
      <div className="flex flex-wrap items-center gap-3 sd-fade-up sd-stagger-3">
        <button
          type="button"
          onClick={() => onNavigate("research")}
          className="inline-flex items-center gap-2 rounded-[14px] bg-[#FFB020] px-4 py-2.5 text-sm font-display font-semibold tracking-tight text-[#07090C] hover:bg-[#FFB020]/90 hover:scale-[1.03] active:scale-[0.98] transition-all duration-150 sd-pulse-ring"
        >
          <FileSearch className="h-4 w-4" />
          <span>{copy.seeEvidence}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("portfolio")}
          className="inline-flex items-center gap-2 rounded-[14px] border border-[rgba(242,235,221,0.16)] bg-[#0D1318] px-4 py-2.5 text-sm font-medium text-[#F2EBDD] hover:border-[#FFB020] hover:scale-[1.02] active:scale-[0.98] transition-all duration-150"
        >
          <PieChart className="h-4 w-4 text-[#6EE7D8]" />
          <span>{copy.seePortfolio}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("shock-lab")}
          className="inline-flex items-center gap-2 rounded-[14px] border border-[rgba(242,235,221,0.16)] bg-[#0D1318] px-4 py-2.5 text-sm font-medium text-[#F2EBDD] hover:border-[#FFB020] hover:scale-[1.02] active:scale-[0.98] transition-all duration-150"
        >
          <FlaskConical className="h-4 w-4 text-[#FFB020]" />
          <span>{copy.tryToFoolIt}</span>
        </button>

        {analysis && (
          <button
            type="button"
            onClick={() =>
              handleReadAloud(
                lang === "hi" ? analysis.plainSummaryHi : analysis.plainSummary
              )
            }
            className="inline-flex items-center gap-2 rounded-[14px] border border-[rgba(242,235,221,0.16)] bg-[#0D1318] px-4 py-2.5 text-sm font-medium text-[#F2EBDD] hover:border-[#FFB020] hover:scale-[1.02] active:scale-[0.98] transition-all duration-150"
          >
            {isSpeaking ? (
              <Square className="h-4 w-4 text-[#FF5A4E]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#FFB020]" />
            )}
            <span>{isSpeaking ? copy.stopReading : copy.readAloud}</span>
          </button>
        )}
      </div>

      {/* 7. Collapsed Advanced Details Accordion */}
      {analysis && (
        <section className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318]">
          <button
            type="button"
            aria-expanded={advancedOpen}
            onClick={() => setAdvancedOpen((o) => !o)}
            className="flex w-full items-center justify-between px-5 py-4 text-left font-serif text-lg font-normal tracking-normal text-[#F2EBDD]"
          >
            <span>{copy.advancedDetails}</span>
            {advancedOpen ? (
              <ChevronUp className="h-4 w-4 text-[#F2EBDD]/65" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#F2EBDD]/65" />
            )}
          </button>

          {advancedOpen && (
            <div className="space-y-4 border-t border-[rgba(242,235,221,0.12)] px-5 py-4 text-sm text-[#F2EBDD]/80">
              <div>
                <div className="font-semibold text-[#F2EBDD]">
                  {lang === "hi" ? "कैलिब्रेशन और ब्रियर स्कोर" : "Calibration"}
                </div>
                <p className="mt-1">
                  {toPlainLabel(
                    analysis.brierSummary?.calibrationStatus ??
                      "NOT_ENOUGH_OUTCOMES",
                    lang
                  )}{" "}
                  (N={analysis.brierSummary?.sampleCount ?? 0})
                </p>
              </div>

              <div>
                <div className="font-semibold text-[#F2EBDD]">
                  {lang === "hi" ? "इंजन" : "Engine used"}
                </div>
                <p className="mt-1">
                  {toPlainLabel(analysis.engineMode, lang)}
                  {analysis.agentExecution
                    ? ` · ${analysis.agentExecution.externalCallsCount} external model call(s)`
                    : ""}
                </p>
              </div>

              <div>
                <div className="font-semibold text-[#F2EBDD]">
                  {lang === "hi" ? "डेटा सीमाएं" : "Data limitations"}
                </div>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {analysis.forecast.limitations.map((lim) => (
                    <li key={lim}>{lim}</li>
                  ))}
                </ul>
              </div>

              {dedupedHistory.length > 0 && (
                <div>
                  <div className="font-semibold text-[#F2EBDD]">
                    {lang === "hi" ? "पूर्वानुमान इतिहास" : "Forecast history"} (
                    {dedupedHistory.length})
                  </div>
                  <ul className="mt-1.5 space-y-1.5">
                    {dedupedHistory.map((snap, idx) => (
                      <li
                        key={snap.id}
                        className="flex items-center justify-between rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#07090C] px-3 py-2"
                      >
                        <span>
                          #{idx + 1} · {snap.triggerLabel}
                        </span>
                        <span className="font-mono text-[#FFB020]">
                          {snap.probabilityPct}% (±{snap.uncertaintyBandPct}%)
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Quiet footnote for unavailable sources */}
      {unavailableSources.length > 0 && (
        <p className="text-sm text-[#F2EBDD]/55">
          {lang === "hi" ? "अनुपलब्ध स्रोत: " : "Currently unavailable sources: "}
          {unavailableSources.map((s) => s.providerName).join(" · ")}
        </p>
      )}
    </div>
  );
}
