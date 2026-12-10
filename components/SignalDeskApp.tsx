"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BookOpen,
  FileSearch,
  FlaskConical,
  Languages,
  LayoutDashboard,
  Menu,
  PieChart,
  Search,
  ShieldAlert,
  TrendingUp,
  X,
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
import { ProviderStatusBadge } from "@/components/StatusBadge";
import { EvidenceDrawer } from "@/components/EvidenceDrawer";
import { NavTab, OverviewView } from "@/components/views/OverviewView";
import { ResearchView } from "@/components/views/ResearchView";
import { ForecastsView } from "@/components/views/ForecastsView";
import { PortfolioView } from "@/components/views/PortfolioView";
import { ShockLabView } from "@/components/views/ShockLabView";
import { MethodologyView } from "@/components/views/MethodologyView";

const PREFS_STORAGE_KEY = "signaldesk.ui.prefs.v1";

const NAV_ITEMS: Array<{
  id: NavTab;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", icon: LayoutDashboard },
  { id: "research", icon: FileSearch },
  { id: "forecasts", icon: TrendingUp },
  { id: "portfolio", icon: PieChart },
  { id: "shock-lab", icon: FlaskConical },
  { id: "methodology", icon: BookOpen },
];

const QUICK_NSE_SYMBOLS = ["RELIANCE", "TCS", "INFY", "HDFCBANK"];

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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
  }

  return (
    <div className="relative min-h-screen bg-[#07090C] text-[#F2EBDD] flex flex-col">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 sd-layered-grid opacity-30"
      />
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#F2EBDD]/12 bg-[#07090C]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((o) => !o)}
              className="border border-[#F2EBDD]/18 bg-[#0D1318] p-2 text-[#F2EBDD]/80 hover:border-[#FFB020] hover:text-[#FFB020] lg:hidden"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileNavOpen}
              aria-controls="workspace-nav"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <Link
              href="/"
              className="flex items-center gap-2.5 focus:outline-none focus:ring-2 focus:ring-[#FFB020]"
              title="Back to SignalDesk landing page"
            >
              <div className="flex h-8 w-8 items-center justify-center border border-[#FFB020]/45 bg-[#0D1318] text-[#FFB020]">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-serif text-lg tracking-tight text-[#F2EBDD]">
                    SignalDesk
                  </span>
                  <span className="hidden text-xs text-[#F2EBDD]/60 sm:inline">
                    · {copy.tagline}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-[#F2EBDD]/55">
                  {copy.subTagline}
                </div>
              </div>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Demo vs Live Mode Switch */}
            <div
              className="inline-flex rounded-lg border border-[#1B2230] bg-[#121722] p-0.5 text-xs"
              role="group"
              aria-label="Data source mode"
            >
              <button
                type="button"
                aria-pressed={mode === "demo"}
                onClick={() => {
                  setSelectedClaim(null);
                  setMode("demo");
                }}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  mode === "demo"
                    ? "bg-[#FBBF24]/20 text-[#FBBF24]"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {copy.demoMode}
              </button>
              <button
                type="button"
                aria-pressed={mode === "live"}
                onClick={() => {
                  setSelectedClaim(null);
                  setMode("live");
                }}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  mode === "live"
                    ? "bg-[#60A5FA]/20 text-[#60A5FA]"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {copy.liveMode}
              </button>
            </div>

            {/* Live data source: only the permitted user-facing provider is selectable. */}
            {mode === "live" && (
              <div
                aria-label="Live market data source"
                title="Yahoo Finance has no supported public market-data API here; Upstox prohibits showing API market data to users of educational and paper-trading platforms."
                className="rounded-lg border border-[#1B2230] bg-[#121722] px-2.5 py-1.5 text-xs font-medium text-white"
              >
                NSE Official MCP · Delayed 1–3 min + EOD
              </div>
            )}

            {/* Demo Entity Selector OR Live NSE Symbol Search */}
            {mode === "demo" ? (
              <>
                <label htmlFor="entity-select" className="sr-only">
                  Select demo company
                </label>
                <select
                  id="entity-select"
                  value={demoEntityId}
                  onChange={(e) => {
                    setSelectedClaim(null);
                    setDemoEntityId(e.target.value);
                  }}
                  className="rounded-lg border border-[#1B2230] bg-[#121722] px-3 py-1.5 text-xs font-medium text-white"
                >
                  {demoEntities.map((ent) => (
                    <option key={ent.id} value={ent.id}>
                      {ent.displayName}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <form
                onSubmit={handleSymbolSubmit}
                className="flex items-center gap-1"
              >
                <label htmlFor="live-symbol-input" className="sr-only">
                  NSE Symbol
                </label>
                <input
                  id="live-symbol-input"
                  type="text"
                  value={symbolInput}
                  onChange={(e) => setSymbolInput(e.target.value.toUpperCase())}
                  placeholder={copy.symbolPlaceholder}
                  className="w-32 rounded-lg border border-[#1B2230] bg-[#121722] px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#60A5FA] px-2.5 py-1.5 text-xs font-semibold text-[#0B0E14] hover:bg-[#60A5FA]/90"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{copy.loadSymbol}</span>
                </button>
              </form>
            )}

            <ProviderStatusBadge
              mode={mode}
              marketRecord={marketRecord}
              marketError={marketError}
              lang={lang}
            />

            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => setLang((l) => (l === "en" ? "hi" : "en"))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B2230] bg-[#121722] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-[#60A5FA]/50"
              aria-label="Toggle English or Hindi language"
              aria-pressed={lang === "hi"}
            >
              <Languages className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
              <span>{lang === "en" ? "EN / हिन्दी" : "हिन्दी / EN"}</span>
            </button>
          </div>
        </div>

        {/* Live Quick Symbol Bar */}
        {mode === "live" && (
          <div className="border-t border-[#1B2230]/70 bg-[#0E131D] px-4 py-1.5 sm:px-6">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <span>Quick NSE symbols:</span>
              {QUICK_NSE_SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => {
                    setSymbolInput(sym);
                    setLiveSymbol(sym);
                  }}
                  className={`rounded px-2 py-0.5 font-mono ${
                    liveSymbol === sym
                      ? "bg-[#60A5FA]/20 text-[#60A5FA]"
                      : "bg-[#121722] text-slate-300 hover:text-white"
                  }`}
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Visible Paper-Only / Educational Disclaimer */}
      <div className="relative z-10 border-b border-[#F2EBDD]/12 bg-[#0D1318]/80 px-4 py-2 text-xs text-[#F2EBDD]/80 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] items-center gap-2">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#FFB020]" aria-hidden="true" />
          <span>{copy.paperBanner}</span>
        </div>
      </div>

      {/* Main Layout */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        {/* Left Navigation */}
        <aside
          id="workspace-nav"
          className={`${
            mobileNavOpen ? "block" : "hidden"
          } w-full shrink-0 lg:block lg:w-56`}
        >
          <nav
            aria-label="Workspace sections"
            className="space-y-1 border border-[#F2EBDD]/12 bg-[#0D1318] p-2"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 border-l-2 px-3 py-2 text-left text-xs font-medium transition-colors ${
                    isActive
                      ? "border-[#FFB020] bg-[#FFB020]/12 text-[#FFB020]"
                      : "border-transparent text-[#F2EBDD]/75 hover:bg-[#07090C] hover:text-[#F2EBDD]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{copy.nav[item.id]}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-4 border border-[#F2EBDD]/12 bg-[#0D1318] p-3.5 text-[11px] text-[#F2EBDD]/65 space-y-1.5">
            <div className="font-semibold text-[#F2EBDD]">
              {copy.engineDisclosure}
            </div>
            <div className="font-mono text-[10px] text-[#6EE7D8]">
              {analysis?.engineMode ?? "LOCAL_DETERMINISTIC"}
            </div>
            <div className="pt-1 text-[#F2EBDD]/50">{copy.noApiKeyNote}</div>
          </div>
        </aside>

        {/* Active Content */}
        <main className="min-w-0 flex-1">
          <div key={activeTab} className="desk-panel-in">
          {activeTab === "overview" && (
            <OverviewView
              mode={mode}
              symbolOrEntityId={activeSymbolOrEntity}
              demoEntity={mode === "demo" ? selectedDemoEntity : undefined}
              marketRecord={marketRecord}
              marketError={marketError}
              analysis={analysis}
              analysisError={analysisError}
              portfolio={portfolio}
              isLoading={isLoading}
              lang={lang}
              onNavigate={setActiveTab}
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
            <ResearchView
              analysis={analysis}
              isLoading={isLoading}
              error={analysisError}
              lang={lang}
              onSelectClaim={setSelectedClaim}
            />
          )}
          {activeTab === "forecasts" && (
            <ForecastsView
              analysis={analysis}
              isLoading={isLoading}
              error={analysisError}
              lang={lang}
              onGoToResearch={() => setActiveTab("research")}
            />
          )}
          {activeTab === "portfolio" && (
            <PortfolioView
              portfolio={portfolio}
              portfolioError={portfolioError}
              isLoading={isLoading}
              shockAdjustmentPct={shockAdjustmentPct}
              onShockAdjustmentChange={(nextAdj) => {
                setShockAdjustmentPct(nextAdj);
                fetchPortfolio(activeSymbolOrEntity, mode, provider, nextAdj);
              }}
              onRetry={() =>
                fetchPortfolio(
                  activeSymbolOrEntity,
                  mode,
                  provider,
                  shockAdjustmentPct
                )
              }
              lang={lang}
            />
          )}
          {activeTab === "shock-lab" && (
            <ShockLabView
              mode={mode}
              entityId={activeSymbolOrEntity}
              entityName={
                mode === "demo"
                  ? selectedDemoEntity.displayName
                  : activeSymbolOrEntity
              }
              analysis={analysis}
              isRunning={isShockRunning}
              error={analysisError}
              lang={lang}
              onInjectAndRerun={handleInjectAndRerun}
              onResetFeed={handleResetFeed}
            />
          )}
          {activeTab === "methodology" && (
            <MethodologyView
              mode={mode}
              marketRecord={marketRecord}
              analysis={analysis}
              lang={lang}
            />
          )}
          </div>
        </main>
      </div>

      {/* Evidence Inspector Drawer */}
      <EvidenceDrawer
        claim={selectedClaim}
        lang={lang}
        onClose={() => setSelectedClaim(null)}
      />
    </div>
  );
}

