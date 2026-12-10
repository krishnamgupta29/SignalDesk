"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  FileSearch,
  FlaskConical,
  Info,
  Languages,
  LayoutDashboard,
  PieChart,
  Search,
} from "lucide-react";
import {
  AnalysisResult,
  EntityProfile,
  ForecastSnapshot,
  Language,
  MarketRecordDTO,
  PortfolioResponseDTO,
  SourceDocument,
  StructuredClaim,
} from "@/lib/types";
import { t } from "@/lib/i18n";
import { EvidenceDrawer } from "@/components/EvidenceDrawer";
import { AboutAnswerDrawer } from "@/components/AboutAnswerDrawer";
import { NavTab, VerdictView } from "@/components/views/VerdictView";
import { EvidenceView } from "@/components/views/EvidenceView";
import { PortfolioView } from "@/components/views/PortfolioView";
import { TestItView } from "@/components/views/TestItView";
import { searchSymbols, NseSymbol } from "@/lib/nse-symbols";

const PREFS_STORAGE_KEY = "signaldesk.ui.prefs.v1";

const NAV_ITEMS: Array<{
  id: NavTab;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", icon: LayoutDashboard },
  { id: "research", icon: FileSearch },
  { id: "portfolio", icon: PieChart },
  { id: "shock-lab", icon: FlaskConical },
];

function extractApiError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object") {
    const obj = payload as {
      error?: string | { code?: string; message?: string };
      errorMessage?: string;
    };
    if (typeof obj.error === "string") return obj.error;
    if (obj.error?.message) return obj.error.message;
    if (obj.errorMessage) return obj.errorMessage;
  }
  return fallback;
}

export function SignalDeskApp({
  demoEntities,
  initialEntityId,
  initialAnalysis,
  initialMarketRecord,
  initialPortfolio,
}: {
  demoEntities: EntityProfile[];
  initialEntityId: string;
  initialAnalysis: AnalysisResult;
  initialMarketRecord: MarketRecordDTO;
  initialPortfolio: PortfolioResponseDTO;
}) {
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [aboutOpen, setAboutOpen] = useState(false);

  const [mode, setMode] = useState<"demo" | "live">("live");
  const [provider] = useState<"nse_mcp">("nse_mcp");
  const [demoEntityId, setDemoEntityId] = useState(initialEntityId);
  const [liveSymbol, setLiveSymbol] = useState("RELIANCE");
  const [symbolInput, setSymbolInput] = useState("RELIANCE");
  const [lang, setLang] = useState<Language>("en");

  const initialKey = `demo:${initialEntityId}`;

  const [marketByKey, setMarketByKey] = useState<
    Record<string, MarketRecordDTO>
  >({ [initialKey]: initialMarketRecord });
  const [marketErrorByKey, setMarketErrorByKey] = useState<
    Record<string, string | null>
  >({});

  const [extraDocsByKey, setExtraDocsByKey] = useState<
    Record<string, SourceDocument[]>
  >({});
  const [historyByKey, setHistoryByKey] = useState<
    Record<string, ForecastSnapshot[]>
  >({
    [initialKey]: initialAnalysis.forecastHistory,
  });
  const [analysisByKey, setAnalysisByKey] = useState<
    Record<string, AnalysisResult>
  >({
    [initialKey]: initialAnalysis,
  });
  const [analysisErrorByKey, setAnalysisErrorByKey] = useState<
    Record<string, string | null>
  >({});

  const [portfolioByKey, setPortfolioByKey] = useState<
    Record<string, PortfolioResponseDTO>
  >({
    [initialKey]: initialPortfolio,
  });
  const [portfolioErrorByKey, setPortfolioErrorByKey] = useState<
    Record<string, string | null>
  >({});
  const [shockAdjustmentPct, setShockAdjustmentPct] = useState(0);

  const [loadingKey, setLoadingKey] = useState<string | null>(
    "live:nse_mcp:RELIANCE"
  );
  const [isShockRunning, setIsShockRunning] = useState(false);
  const [selectedClaim, setSelectedClaim] = useState<StructuredClaim | null>(
    null
  );

  const requestSeqRef = useRef(0);
  const portfolioSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const portfolioAbortRef = useRef<AbortController | null>(null);

  const activeSymbolOrEntity = mode === "demo" ? demoEntityId : liveSymbol;
  const stateKey =
    mode === "demo"
      ? `demo:${demoEntityId}`
      : `live:${provider}:${liveSymbol}`;
  const activeKeyRef = useRef(stateKey);
  activeKeyRef.current = stateKey;

  const marketRecord = marketByKey[stateKey] ?? null;
  const marketError = marketErrorByKey[stateKey] ?? null;
  const analysis = analysisByKey[stateKey] ?? null;
  const analysisError = analysisErrorByKey[stateKey] ?? null;
  const portfolio = portfolioByKey[stateKey] ?? null;
  const portfolioError = portfolioErrorByKey[stateKey] ?? null;
  const isLoading = loadingKey === stateKey;

  const copy = t(lang);

  const selectedDemoEntity = useMemo(
    () =>
      demoEntities.find((e) => e.id === demoEntityId) ?? demoEntities[0],
    [demoEntities, demoEntityId]
  );

  // Restore harmless UI preferences on mount without hydration mismatch
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
        if (!raw) return;
        const prefs = JSON.parse(raw) as {
          lang?: Language;
          mode?: "demo" | "live";
          provider?: "nse_mcp" | "yahoo" | "upstox";
          liveSymbol?: string;
          demoEntityId?: string;
        };
        if (prefs.lang === "en" || prefs.lang === "hi") setLang(prefs.lang);
        // Older builds persisted disabled provider choices. Always restore the
        // supported source so returning users cannot get stuck on a dead option.
        if (prefs.liveSymbol) {
          setLiveSymbol(prefs.liveSymbol);
          setSymbolInput(prefs.liveSymbol);
        }
        if (
          prefs.demoEntityId &&
          demoEntities.some((e) => e.id === prefs.demoEntityId)
        ) {
          setDemoEntityId(prefs.demoEntityId);
        }
      } catch {
        // Ignore malformed localStorage
      }
    });
  }, [demoEntities]);

  // Save harmless UI preferences
  useEffect(() => {
    try {
      window.localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ lang, mode, provider, liveSymbol, demoEntityId })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [lang, mode, provider, liveSymbol, demoEntityId]);

  const fetchPortfolio = useCallback(
    async (
      entityId: string,
      nextMode: "demo" | "live",
      nextProvider: "nse_mcp" | "yahoo" | "upstox",
      adjPct: number,
      externalSignal?: AbortSignal
    ) => {
      const targetKey =
        nextMode === "demo"
          ? `demo:${entityId}`
          : `live:${nextProvider}:${entityId}`;
      const pSeq = ++portfolioSeqRef.current;

      let localController: AbortController | null = null;
      let signal = externalSignal;
      if (!signal) {
        portfolioAbortRef.current?.abort();
        localController = new AbortController();
        portfolioAbortRef.current = localController;
        signal = localController.signal;
      }

      setPortfolioErrorByKey((prev) => ({ ...prev, [targetKey]: null }));
      try {
        const res = await fetch("/api/portfolio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            selectedEntityId: entityId,
            mode: nextMode,
            provider: nextProvider,
            shockAdjustmentPct: adjPct,
          }),
          signal,
        });
        const json = await res.json().catch(() => null);

        if (
          pSeq !== portfolioSeqRef.current ||
          activeKeyRef.current !== targetKey
        ) {
          return;
        }

        if (!res.ok) {
          throw new Error(
            extractApiError(json, `Portfolio request failed (${res.status})`)
          );
        }
        setPortfolioByKey((prev) => ({
          ...prev,
          [targetKey]: json as PortfolioResponseDTO,
        }));
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        if (
          pSeq !== portfolioSeqRef.current ||
          activeKeyRef.current !== targetKey
        ) {
          return;
        }
        setPortfolioErrorByKey((prev) => ({
          ...prev,
          [targetKey]:
            err instanceof Error ? err.message : "Failed to load portfolio.",
        }));
      }
    },
    []
  );

  const loadWorkspaceData = useCallback(
    async (params: {
      nextMode: "demo" | "live";
      nextProvider: "nse_mcp" | "yahoo" | "upstox";
      nextSymbol: string;
      nextLang: Language;
      extraDocs: SourceDocument[];
      prevHistory: ForecastSnapshot[];
      adjPct: number;
    }) => {
      const targetKey =
        params.nextMode === "demo"
          ? `demo:${params.nextSymbol}`
          : `live:${params.nextProvider}:${params.nextSymbol}`;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++requestSeqRef.current;

      setLoadingKey(targetKey);
      setMarketErrorByKey((prev) => ({ ...prev, [targetKey]: null }));
      setAnalysisErrorByKey((prev) => ({ ...prev, [targetKey]: null }));

      try {
        // 1. Fetch Market Record
        const mUrl = `/api/market?entityId=${encodeURIComponent(
          params.nextSymbol
        )}&mode=${params.nextMode}&provider=${params.nextProvider}`;
        const mRes = await fetch(mUrl, { signal: controller.signal });
        const mJson = await mRes.json().catch(() => null);

        if (
          seq !== requestSeqRef.current ||
          activeKeyRef.current !== targetKey
        ) {
          return;
        }

        if (!mRes.ok) {
          const msg = extractApiError(
            mJson,
            `Market provider returned HTTP ${mRes.status}.`
          );
          if (mJson && typeof mJson === "object" && "providerStatus" in mJson) {
            setMarketByKey((prev) => ({
              ...prev,
              [targetKey]: mJson as MarketRecordDTO,
            }));
          }
          setMarketErrorByKey((prev) => ({ ...prev, [targetKey]: msg }));
          setAnalysisErrorByKey((prev) => ({ ...prev, [targetKey]: msg }));
          await fetchPortfolio(
            params.nextSymbol,
            params.nextMode,
            params.nextProvider,
            params.adjPct,
            controller.signal
          );
          return;
        }

        setMarketByKey((prev) => ({
          ...prev,
          [targetKey]: mJson as MarketRecordDTO,
        }));

        // 2. Run Analysis Pipeline
        const aRes = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entityId: params.nextSymbol,
            mode: params.nextMode,
            provider: params.nextProvider,
            language: params.nextLang,
            extraDocs: params.extraDocs,
            previousHistory: params.prevHistory,
          }),
          signal: controller.signal,
        });
        const aJson = await aRes.json().catch(() => null);

        if (
          seq !== requestSeqRef.current ||
          activeKeyRef.current !== targetKey
        ) {
          return;
        }

        if (!aRes.ok) {
          const msg = extractApiError(
            aJson,
            `Analysis failed (${aRes.status}).`
          );
          setAnalysisErrorByKey((prev) => ({ ...prev, [targetKey]: msg }));
        } else {
          const aData = aJson as AnalysisResult;
          setAnalysisByKey((prev) => ({ ...prev, [targetKey]: aData }));
          setHistoryByKey((prev) => ({
            ...prev,
            [targetKey]: aData.forecastHistory,
          }));
        }

        // 3. Fetch Paper Portfolio
        await fetchPortfolio(
          params.nextSymbol,
          params.nextMode,
          params.nextProvider,
          params.adjPct,
          controller.signal
        );
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        if (
          seq !== requestSeqRef.current ||
          activeKeyRef.current !== targetKey
        ) {
          return;
        }
        const msg = err instanceof Error ? err.message : "Network error.";
        setMarketErrorByKey((prev) => ({ ...prev, [targetKey]: msg }));
        setAnalysisErrorByKey((prev) => ({ ...prev, [targetKey]: msg }));
      } finally {
        if (seq === requestSeqRef.current) {
          setLoadingKey((curr) => (curr === targetKey ? null : curr));
        }
      }
    },
    [fetchPortfolio]
  );

  // Trigger reload when mode, provider, or symbol changes.
  // Skip initial fetch ONLY if starting in demo mode on the SSR-seeded entity.
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (mode === "demo" && activeSymbolOrEntity === initialEntityId) {
        return;
      }
    }
    loadWorkspaceData({
      nextMode: mode,
      nextProvider: provider,
      nextSymbol: activeSymbolOrEntity,
      nextLang: lang,
      extraDocs: extraDocsByKey[stateKey] ?? [],
      prevHistory: historyByKey[stateKey] ?? [],
      adjPct: shockAdjustmentPct,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, provider, activeSymbolOrEntity]);

  async function handleInjectAndRerun(doc: SourceDocument) {
    const targetKey = stateKey;
    const targetEntity = activeSymbolOrEntity;
    const targetMode = mode;
    const targetProvider = provider;

    setIsShockRunning(true);
    setAnalysisErrorByKey((prev) => ({ ...prev, [targetKey]: null }));
    const nextExtra = [...(extraDocsByKey[targetKey] ?? []), doc];
    setExtraDocsByKey((prev) => ({ ...prev, [targetKey]: nextExtra }));

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityId: targetEntity,
          mode: targetMode,
          provider: targetProvider,
          language: lang,
          extraDocs: nextExtra,
          previousHistory: historyByKey[targetKey] ?? [],
        }),
      });
      const json = await res.json().catch(() => null);
      if (activeKeyRef.current !== targetKey) return;
      if (!res.ok) {
        throw new Error(extractApiError(json, `Analysis failed (${res.status})`));
      }
      const data = json as AnalysisResult;
      setAnalysisByKey((prev) => ({ ...prev, [targetKey]: data }));
      setHistoryByKey((prev) => ({
        ...prev,
        [targetKey]: data.forecastHistory,
      }));
      const nextAdj = data.forecast.probabilityPct >= 58 ? 5 : 0;
      setShockAdjustmentPct(nextAdj);
      await fetchPortfolio(targetEntity, targetMode, targetProvider, nextAdj);
    } catch (err) {
      if (activeKeyRef.current !== targetKey) return;
      setAnalysisErrorByKey((prev) => ({
        ...prev,
        [targetKey]:
          err instanceof Error ? err.message : "Scenario rerun failed.",
      }));
    } finally {
      setIsShockRunning(false);
    }
  }

  async function handleResetFeed() {
    setIsShockRunning(true);
    setExtraDocsByKey((prev) => ({ ...prev, [stateKey]: [] }));
    setHistoryByKey((prev) => ({ ...prev, [stateKey]: [] }));
    setShockAdjustmentPct(0);
    await loadWorkspaceData({
      nextMode: mode,
      nextProvider: provider,
      nextSymbol: activeSymbolOrEntity,
      nextLang: lang,
      extraDocs: [],
      prevHistory: [],
      adjPct: 0,
    });
    setIsShockRunning(false);
  }

  function handleSymbolSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = symbolInput.trim().toUpperCase();
    if (!cleaned) return;
    setSelectedClaim(null);
    setLiveSymbol(cleaned);
    setSuggestions([]);
  }

  // Autocomplete state
  const [suggestions, setSuggestions] = useState<NseSymbol[]>([]);
  const [suggHighlight, setSuggHighlight] = useState(-1);
  const suggestionsRef = useRef<HTMLUListElement>(null);

  function handleSymbolInputChange(val: string) {
    setSymbolInput(val.toUpperCase());
    setSuggHighlight(-1);
    setSuggestions(val.trim().length >= 1 ? searchSymbols(val) : []);
  }

  function pickSuggestion(sym: NseSymbol) {
    setSymbolInput(sym.symbol);
    setSelectedClaim(null);
    setLiveSymbol(sym.symbol);
    setSuggestions([]);
    setSuggHighlight(-1);
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!suggestions.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSuggHighlight((h) => Math.min(h + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSuggHighlight((h) => Math.max(h - 1, -1));
    } else if (e.key === "Enter" && suggHighlight >= 0) {
      e.preventDefault();
      pickSuggestion(suggestions[suggHighlight]);
    } else if (e.key === "Escape") {
      setSuggestions([]);
    }
  }

  return (
    <div className="relative min-h-screen bg-[#07090C] text-[#F2EBDD] flex flex-col">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 sd-layered-grid opacity-30"
      />

      {/* ── DESKTOP: sidebar layout ── */}
      <div className="hidden md:flex flex-col h-screen overflow-hidden">

        {/* ── TOP TICKER SLIDESHOW ── */}
        <div className="sticky top-0 z-40 h-9 overflow-hidden border-b border-[rgba(242,235,221,0.08)] bg-[#0D1318] flex items-center shrink-0">
          <div className="sd-marquee-track gap-0 select-none" aria-hidden="true">
            {[
              { label: mode === "demo" ? (demoEntities[0]?.displayName ?? "RELIANCE") : (marketRecord?.symbol ?? liveSymbol), price: marketRecord?.lastPrice, chg: marketRecord?.priceChangePct },
              { label: "Paper portfolio · ₹1,00,000 virtual", price: null, chg: null },
              { label: "Educational · not investment advice", price: null, chg: null },
              { label: "Live NSE data · delayed", price: null, chg: null },
              // duplicate for seamless loop
              { label: mode === "demo" ? (demoEntities[0]?.displayName ?? "RELIANCE") : (marketRecord?.symbol ?? liveSymbol), price: marketRecord?.lastPrice, chg: marketRecord?.priceChangePct },
              { label: "Paper portfolio · ₹1,00,000 virtual", price: null, chg: null },
              { label: "Educational · not investment advice", price: null, chg: null },
              { label: "Live NSE data · delayed", price: null, chg: null },
            ].map((item, i) => (
              <span key={i} className="inline-flex items-center gap-3 px-8 text-xs font-mono whitespace-nowrap border-r border-[rgba(242,235,221,0.08)]">
                <span className="text-[#FFB020]/90 font-semibold tracking-wide">{item.label}</span>
                {item.price !== null && item.price !== undefined && (
                  <span className="text-[#F2EBDD]/70">₹{item.price.toFixed(2)}</span>
                )}
                {item.chg !== null && item.chg !== undefined && (
                  <span className={item.chg >= 0 ? "text-[#6EE7D8]" : "text-[#FF5A4E]"}>
                    {item.chg >= 0 ? "▲" : "▼"} {Math.abs(item.chg).toFixed(2)}%
                  </span>
                )}
              </span>
            ))}
          </div>
          {/* fade edges */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#0D1318] to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#0D1318] to-transparent" />
        </div>

        {/* sidebar + content row */}
        <div className="flex flex-1 min-h-0">
        {/* Left Sidebar */}
        <aside className="sticky top-9 h-[calc(100vh-2.25rem)] w-64 shrink-0 flex flex-col border-r border-[rgba(242,235,221,0.12)] bg-[#07090C]/95 backdrop-blur z-30 overflow-y-auto">
          {/* Logo */}
          <div className="px-5 pt-6 pb-4 border-b border-[rgba(242,235,221,0.12)]">
            <Link
              href="/"
              className="flex items-center gap-2.5 focus:outline-none focus:ring-2 focus:ring-[#FFB020] rounded-lg"
              title="Back to SignalDesk landing page"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#FFB020]/45 bg-[#0D1318] text-[#FFB020] sd-pulse-ring">
                <Activity className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <span className="font-display text-xl font-700 tracking-tight text-[#F2EBDD]">
                SignalDesk
              </span>
            </Link>
          </div>

          {/* Search */}
          <div className="px-4 py-4 border-b border-[rgba(242,235,221,0.12)]">
            {mode === "demo" ? (
              <div className="space-y-1.5">
                <label htmlFor="entity-select-sb" className="block text-xs text-[#F2EBDD]/55">
                  Sample company
                </label>
                <select
                  id="entity-select-sb"
                  value={demoEntityId}
                  onChange={(e) => { setSelectedClaim(null); setDemoEntityId(e.target.value); }}
                  className="w-full rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#0D1318] px-3 py-2 text-sm text-[#F2EBDD]"
                >
                  {demoEntities.map((ent) => (
                    <option key={ent.id} value={ent.id}>{ent.displayName}</option>
                  ))}
                </select>
              </div>
            ) : (
              <form onSubmit={handleSymbolSubmit} className="space-y-2">
                <label htmlFor="live-symbol-sb" className="block text-xs text-[#F2EBDD]/55">
                  NSE symbol
                </label>
                <div className="relative flex gap-1.5">
                  <input
                    id="live-symbol-sb"
                    type="text"
                    value={symbolInput}
                    autoComplete="off"
                    onChange={(e) => handleSymbolInputChange(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    onBlur={() => setTimeout(() => setSuggestions([]), 150)}
                    placeholder={copy.symbolPlaceholder}
                    className="min-w-0 flex-1 rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#0D1318] px-3 py-2 font-mono text-sm text-[#F2EBDD] placeholder:text-[#F2EBDD]/40 focus:border-[#FFB020]/60 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#FFB020] px-3 py-2 text-sm font-semibold text-[#07090C] hover:bg-[#FFB020]/90"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>{copy.loadSymbol}</span>
                  </button>

                  {/* Autocomplete dropdown */}
                  {suggestions.length > 0 && (
                    <ul
                      ref={suggestionsRef}
                      className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-[rgba(242,235,221,0.14)] bg-[#0D1318] shadow-2xl"
                      role="listbox"
                      aria-label="Symbol suggestions"
                    >
                      {suggestions.map((s, i) => (
                        <li
                          key={s.symbol}
                          role="option"
                          aria-selected={i === suggHighlight}
                          onMouseDown={() => pickSuggestion(s)}
                          className={`flex cursor-pointer items-center gap-2.5 px-3 py-2.5 transition-colors ${
                            i === suggHighlight
                              ? "bg-[#FFB020]/15"
                              : "hover:bg-[rgba(242,235,221,0.06)]"
                          }`}
                        >
                          <span className="font-mono text-sm font-semibold text-[#FFB020] w-24 shrink-0">
                            {s.symbol}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-xs text-[#F2EBDD]/85">{s.name}</div>
                            <div className="text-[11px] text-[#F2EBDD]/40">{s.sector}</div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* Nav tabs */}
          <nav aria-label="Workspace sections" className="flex-1 px-3 py-4 space-y-1">
            {NAV_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setActiveTab(item.id)}
                  className={[
                    "w-full flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 sd-slide-right",
                    `sd-stagger-${Math.min(idx + 1, 5)}`,
                    isActive
                      ? "bg-[#FFB020]/12 text-[#FFB020] border border-[#FFB020]/30 sd-nav-active"
                      : "text-[#F2EBDD]/65 hover:bg-[rgba(242,235,221,0.06)] hover:text-[#F2EBDD] hover:translate-x-0.5 border border-transparent",
                  ].join(" ")}
                >
                  <Icon className={`h-4 w-4 shrink-0 transition-transform duration-200 ${isActive ? "scale-110" : ""}`} aria-hidden="true" />
                  <span className={isActive ? "font-display font-semibold tracking-tight" : ""}>{copy.nav[item.id]}</span>
                  {isActive && (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#FFB020] sd-badge-pop" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Bottom controls */}
          <div className="px-4 py-4 border-t border-[rgba(242,235,221,0.12)] space-y-2">
            {/* Live / Sample */}
            <div
              className="flex rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-0.5 text-xs"
              role="group"
              aria-label="Data source mode"
            >
              <button
                type="button"
                aria-pressed={mode === "live"}
                onClick={() => { setSelectedClaim(null); setMode("live"); }}
                className={`flex-1 rounded-md py-1.5 font-medium transition-colors ${
                  mode === "live" ? "bg-[#6EE7D8]/20 text-[#6EE7D8]" : "text-[#F2EBDD]/60 hover:text-[#F2EBDD]"
                }`}
              >
                {copy.liveMode}
              </button>
              <button
                type="button"
                aria-pressed={mode === "demo"}
                onClick={() => { setSelectedClaim(null); setMode("demo"); }}
                className={`flex-1 rounded-md py-1.5 font-medium transition-colors ${
                  mode === "demo" ? "bg-[#FFB020]/20 text-[#FFB020]" : "text-[#F2EBDD]/60 hover:text-[#F2EBDD]"
                }`}
              >
                {copy.demoMode}
              </button>
            </div>

            {/* Language + About row */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLang((l) => (l === "en" ? "hi" : "en"))}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#0D1318] px-2 py-1.5 text-xs font-medium text-[#F2EBDD]/85 hover:border-[#FFB020]/50"
                aria-label="Toggle language"
                aria-pressed={lang === "hi"}
              >
                <Languages className="h-3.5 w-3.5 text-[#FFB020]" aria-hidden="true" />
                <span>{lang === "en" ? "EN / हिन्दी" : "हिन्दी / EN"}</span>
              </button>
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                aria-label={copy.aboutThisAnswer}
                className="inline-flex items-center justify-center rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#0D1318] px-2.5 py-1.5 text-xs text-[#F2EBDD]/85 hover:border-[#FFB020]/50"
              >
                <Info className="h-3.5 w-3.5 text-[#6EE7D8]" aria-hidden="true" />
              </button>
            </div>

            {/* Footer line */}
            <p className="text-[11px] text-[#F2EBDD]/40 leading-tight">{copy.paperBanner}</p>
          </div>
        </aside>

        {/* Main content */}
        <main className="relative z-10 flex-1 overflow-y-auto px-6 py-6">
          <div key={activeTab} className="desk-panel-in w-full space-y-0">
            {activeTab === "overview" && (
              <VerdictView
                mode={mode}
                symbolOrEntityId={activeSymbolOrEntity}
                demoEntity={mode === "demo" ? selectedDemoEntity : undefined}
                marketRecord={marketRecord}
                marketError={marketError}
                analysis={analysis}
                analysisError={analysisError}
                isLoading={isLoading}
                lang={lang}
                onNavigate={setActiveTab}
                onSelectClaim={setSelectedClaim}
                onRetry={() =>
                  loadWorkspaceData({
                    nextMode: mode,
                    nextProvider: provider,
                    nextSymbol: activeSymbolOrEntity,
                    nextLang: lang,
                    extraDocs: extraDocsByKey[stateKey] ?? [],
                    prevHistory: historyByKey[stateKey] ?? [],
                    adjPct: shockAdjustmentPct,
                  })
                }
              />
            )}
            {activeTab === "research" && (
              <EvidenceView
                analysis={analysis}
                isLoading={isLoading}
                error={analysisError}
                lang={lang}
                onSelectClaim={setSelectedClaim}
              />
            )}
            {activeTab === "portfolio" && (
              <PortfolioView
                portfolio={portfolio}
                portfolioError={portfolioError}
                isLoading={isLoading}
                onRetry={() =>
                  fetchPortfolio(activeSymbolOrEntity, mode, provider, shockAdjustmentPct)
                }
                lang={lang}
              />
            )}
            {activeTab === "shock-lab" && (
              <TestItView
                mode={mode}
                entityId={activeSymbolOrEntity}
                entityName={mode === "demo" ? selectedDemoEntity.displayName : activeSymbolOrEntity}
                analysis={analysis}
                isRunning={isShockRunning}
                error={analysisError}
                lang={lang}
                onInjectAndRerun={handleInjectAndRerun}
                onResetFeed={handleResetFeed}
              />
            )}
          </div>
        </main>
        </div>{/* end sidebar+content row */}
      </div>{/* end desktop wrapper */}

      {/* ── MOBILE: original top-bar + bottom tab layout ── */}
      <div className="flex flex-col md:hidden min-h-screen">
        <header className="sticky top-0 z-30 border-b border-[rgba(242,235,221,0.12)] bg-[#07090C]/95 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-[#FFB020]">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#FFB020]/45 bg-[#0D1318] text-[#FFB020]">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-serif text-xl tracking-normal text-[#F2EBDD]">SignalDesk</span>
            </Link>
            <div className="flex items-center gap-2">
              {mode === "demo" ? (
                <select
                  value={demoEntityId}
                  onChange={(e) => { setSelectedClaim(null); setDemoEntityId(e.target.value); }}
                  className="rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#0D1318] px-3 py-1.5 text-sm text-[#F2EBDD]"
                >
                  {demoEntities.map((ent) => <option key={ent.id} value={ent.id}>{ent.displayName}</option>)}
                </select>
              ) : (
                <form onSubmit={handleSymbolSubmit} className="flex items-center gap-1.5">
                  <div className="relative">
                    <input
                      type="text"
                      value={symbolInput}
                      autoComplete="off"
                      onChange={(e) => handleSymbolInputChange(e.target.value)}
                      onKeyDown={handleSearchKeyDown}
                      onBlur={() => setTimeout(() => setSuggestions([]), 150)}
                      placeholder={copy.symbolPlaceholder}
                      className="w-28 rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#0D1318] px-3 py-1.5 font-mono text-sm text-[#F2EBDD] placeholder:text-[#F2EBDD]/40 focus:border-[#FFB020]/60 focus:outline-none"
                    />
                    {suggestions.length > 0 && (
                      <ul className="absolute left-0 top-full z-50 mt-1 w-64 overflow-hidden rounded-xl border border-[rgba(242,235,221,0.14)] bg-[#0D1318] shadow-2xl">
                        {suggestions.map((s, i) => (
                          <li key={s.symbol}
                            onMouseDown={() => pickSuggestion(s)}
                            className={`flex cursor-pointer items-center gap-2 px-3 py-2 ${i === suggHighlight ? "bg-[#FFB020]/15" : "hover:bg-[rgba(242,235,221,0.06)]"}`}
                          >
                            <span className="font-mono text-xs font-semibold text-[#FFB020] w-20 shrink-0">{s.symbol}</span>
                            <span className="truncate text-xs text-[#F2EBDD]/75">{s.name}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-[#FFB020] px-3 py-1.5 text-sm font-semibold text-[#07090C]">
                    <Search className="h-3.5 w-3.5" /><span>{copy.loadSymbol}</span>
                  </button>
                </form>
              )}
              <button
                type="button"
                onClick={() => setLang((l) => (l === "en" ? "hi" : "en"))}
                className="rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-1.5 text-xs text-[#F2EBDD]/85"
              >
                <Languages className="h-3.5 w-3.5 text-[#FFB020]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-1.5 text-xs text-[#F2EBDD]/85"
              >
                <Info className="h-3.5 w-3.5 text-[#6EE7D8]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        <main className="relative z-10 flex-1 px-4 py-5 pb-24">
          <div key={activeTab} className="desk-panel-in">
            {activeTab === "overview" && (
              <VerdictView
                mode={mode}
                symbolOrEntityId={activeSymbolOrEntity}
                demoEntity={mode === "demo" ? selectedDemoEntity : undefined}
                marketRecord={marketRecord}
                marketError={marketError}
                analysis={analysis}
                analysisError={analysisError}
                isLoading={isLoading}
                lang={lang}
                onNavigate={setActiveTab}
                onSelectClaim={setSelectedClaim}
                onRetry={() =>
                  loadWorkspaceData({
                    nextMode: mode,
                    nextProvider: provider,
                    nextSymbol: activeSymbolOrEntity,
                    nextLang: lang,
                    extraDocs: extraDocsByKey[stateKey] ?? [],
                    prevHistory: historyByKey[stateKey] ?? [],
                    adjPct: shockAdjustmentPct,
                  })
                }
              />
            )}
            {activeTab === "research" && (
              <EvidenceView
                analysis={analysis}
                isLoading={isLoading}
                error={analysisError}
                lang={lang}
                onSelectClaim={setSelectedClaim}
              />
            )}
            {activeTab === "portfolio" && (
              <PortfolioView
                portfolio={portfolio}
                portfolioError={portfolioError}
                isLoading={isLoading}
                onRetry={() => fetchPortfolio(activeSymbolOrEntity, mode, provider, shockAdjustmentPct)}
                lang={lang}
              />
            )}
            {activeTab === "shock-lab" && (
              <TestItView
                mode={mode}
                entityId={activeSymbolOrEntity}
                entityName={mode === "demo" ? selectedDemoEntity.displayName : activeSymbolOrEntity}
                analysis={analysis}
                isRunning={isShockRunning}
                error={analysisError}
                lang={lang}
                onInjectAndRerun={handleInjectAndRerun}
                onResetFeed={handleResetFeed}
              />
            )}
          </div>
        </main>

        <footer className="border-t border-[rgba(242,235,221,0.12)] bg-[#07090C] px-4 py-2 pb-20 text-center text-xs text-[#F2EBDD]/60">
          {copy.paperBanner}
        </footer>

        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[rgba(242,235,221,0.12)] bg-[#07090C]/95 backdrop-blur"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium ${
                  isActive ? "text-[#FFB020]" : "text-[#F2EBDD]/65"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{copy.nav[item.id]}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Evidence Inspector Drawer */}
      <EvidenceDrawer
        claim={selectedClaim}
        lang={lang}
        onClose={() => setSelectedClaim(null)}
      />

      {/* About This Answer Drawer */}
      <AboutAnswerDrawer
        isOpen={aboutOpen}
        mode={mode}
        marketRecord={marketRecord}
        analysis={analysis}
        lang={lang}
        onClose={() => setAboutOpen(false)}
      />
    </div>
  );
}

