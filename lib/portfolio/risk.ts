import { computeQuantitativeForecast } from "@/lib/analysis/forecast";
import {
  fetchNormalizedMarketData,
  getEntities,
} from "@/lib/data/dataset-loader";
import { NormalizedMarketRecord } from "@/lib/data/market-provider";
import { LiveProviderId } from "@/lib/data/provider-policy";
import {
  EntityProfile,
  PortfolioPosition,
  PortfolioResponseDTO,
  PricePoint,
  StressScenario,
} from "@/lib/types";

export const PAPER_CAPITAL_INR = 100000;

/**
 * Educational Default Risk Policy.
 * Enforced in code on every portfolio calculation and shock rerun.
 */
export const RISK_LIMITS = {
  maxSinglePositionPct: 20,
  maxSectorExposurePct: 35,
  maxDrawdownLimitPct: 12,
  riskFreeRateAnnualPct: 6.5, // Illustrative Indian 91-day T-Bill proxy
  isEducationalDefault: true,
} as const;

export interface DatedPortfolioMetrics {
  available: boolean;
  periodsCount: number;
  portfolioReturnPct: number | null;
  benchmarkReturnPct: number | null;
  annualisedVolatilityPct: number | null;
  sharpeRatio: number | null;
  maxDrawdownPct: number | null;
  riskFreeRateAnnualPct: number;
  formulaNote: string;
  unavailableReason?: string;
}

/**
 * Computes genuine portfolio return series, volatility, Sharpe ratio, and max drawdown
 * from dated priceSeries of held entities.
 */
export function computePortfolioSeriesMetrics(
  positions: PortfolioPosition[],
  entities: EntityProfile[],
  cashPct: number
): DatedPortfolioMetrics {
  const entityMap = new Map(entities.map((e) => [e.id, e]));
  const activePositions = positions.filter((p) => p.allocationPct > 0);
  if (activePositions.length === 0) {
    return {
      available: false,
      periodsCount: 0,
      portfolioReturnPct: 0,
      benchmarkReturnPct: 0,
      annualisedVolatilityPct: 0,
      sharpeRatio: null,
      maxDrawdownPct: 0,
      riskFreeRateAnnualPct: RISK_LIMITS.riskFreeRateAnnualPct,
      formulaNote: "100% cash position; no equity return series.",
      unavailableReason: "No active equity positions.",
    };
  }

  // Intersect common dates across all held entities
  const firstEntity = entityMap.get(activePositions[0].entityId);
  const commonDates = (firstEntity?.priceSeries ?? [])
    .map((pt) => pt.date)
    .filter((d) =>
      activePositions.every((p) =>
        entityMap.get(p.entityId)?.priceSeries.some((pt) => pt.date === d)
      )
    );

  const suspectedDiscontinuity = activePositions.find((position) => {
    const series = (entityMap.get(position.entityId)?.priceSeries ?? [])
      .filter((point) => commonDates.includes(point.date))
      .slice()
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    return series.some((point, index) => {
      if (index === 0) return false;
      const previous = series[index - 1].close;
      return previous > 0 && Math.abs((point.close - previous) / previous) > 0.35;
    });
  });
  if (suspectedDiscontinuity) {
    return {
      available: false,
      periodsCount: Math.max(0, commonDates.length - 1),
      portfolioReturnPct: null,
      benchmarkReturnPct: null,
      annualisedVolatilityPct: null,
      sharpeRatio: null,
      maxDrawdownPct: null,
      riskFreeRateAnnualPct: RISK_LIMITS.riskFreeRateAnnualPct,
      formulaNote:
        "Risk metrics withheld because an unadjusted >35% one-period price discontinuity can distort returns.",
      unavailableReason: "Potential split/bonus or extreme price discontinuity for " + suspectedDiscontinuity.displayName + "; verify corporate actions before interpreting Sharpe or drawdown.",
    };
  }

  if (commonDates.length < 5) {
    return {
      available: false,
      periodsCount: commonDates.length,
      portfolioReturnPct: null,
      benchmarkReturnPct: null,
      annualisedVolatilityPct: null,
      sharpeRatio: null,
      maxDrawdownPct: null,
      riskFreeRateAnnualPct: RISK_LIMITS.riskFreeRateAnnualPct,
      formulaNote:
        "Sharpe = (Annualised Return - Risk-Free Rate) / Annualised Volatility",
      unavailableReason: `Insufficient aligned dated periods (${commonDates.length} < 5 required).`,
    };
  }

  // Detect bar frequency (daily vs weekly) from median day gap
  const dayGaps: number[] = [];
  for (let i = 1; i < commonDates.length; i++) {
    const gap =
      (Date.parse(commonDates[i]) - Date.parse(commonDates[i - 1])) /
      (1000 * 60 * 60 * 24);
    if (Number.isFinite(gap) && gap > 0) dayGaps.push(gap);
  }
  const avgGapDays =
    dayGaps.length > 0
      ? dayGaps.reduce((a, b) => a + b, 0) / dayGaps.length
      : 7;
  const periodsPerYear = avgGapDays <= 2.5 ? 252 : 52;
  const stepDays = avgGapDays;

  // Build dated portfolio equity curve (starting at 100)
  const periodReturns: number[] = [];
  const benchReturns: number[] = [];
  let equity = 100;
  let peak = 100;
  let maxDrawdown = 0;

  for (let i = 1; i < commonDates.length; i++) {
    const prevDate = commonDates[i - 1];
    const currDate = commonDates[i];

    let portRet = 0;
    for (const pos of activePositions) {
      const ent = entityMap.get(pos.entityId)!;
      const prevPt = ent.priceSeries.find((pt) => pt.date === prevDate)!;
      const currPt = ent.priceSeries.find((pt) => pt.date === currDate)!;
      const r =
        prevPt.close > 0 ? (currPt.close - prevPt.close) / prevPt.close : 0;
      portRet += (pos.allocationPct / 100) * r;
    }

    // Cash earns prorated risk-free rate
    const rfStep = (RISK_LIMITS.riskFreeRateAnnualPct / 100) * (stepDays / 365);
    portRet += (cashPct / 100) * rfStep;

    periodReturns.push(portRet);
    equity *= 1 + portRet;
    if (equity > peak) peak = equity;
    const dd = (peak - equity) / peak;
    if (dd > maxDrawdown) maxDrawdown = dd;

    const bPrev = firstEntity!.priceSeries.find((pt) => pt.date === prevDate)!;
    const bCurr = firstEntity!.priceSeries.find((pt) => pt.date === currDate)!;
    benchReturns.push(
      bPrev.benchmark > 0 ? (bCurr.benchmark - bPrev.benchmark) / bPrev.benchmark : 0
    );
  }

  const totalPortRetPct = Number((equity - 100).toFixed(2));
  const benchEquity = benchReturns.reduce((acc, r) => acc * (1 + r), 100);
  const totalBenchRetPct = Number((benchEquity - 100).toFixed(2));

  const meanStep =
    periodReturns.reduce((a, b) => a + b, 0) / periodReturns.length;
  const variance =
    periodReturns.reduce((acc, r) => acc + (r - meanStep) ** 2, 0) /
    Math.max(1, periodReturns.length - 1);
  const annualisedReturn = meanStep * periodsPerYear;
  const annualisedVol = Math.sqrt(variance) * Math.sqrt(periodsPerYear);

  const sharpeRatio =
    annualisedVol > 0.0001
      ? Number(
          (
            (annualisedReturn - RISK_LIMITS.riskFreeRateAnnualPct / 100) /
            annualisedVol
          ).toFixed(2)
        )
      : null;

  return {
    available: true,
    periodsCount: periodReturns.length,
    portfolioReturnPct: totalPortRetPct,
    benchmarkReturnPct: totalBenchRetPct,
    annualisedVolatilityPct: Number((annualisedVol * 100).toFixed(2)),
    sharpeRatio,
    maxDrawdownPct: Number((maxDrawdown * 100).toFixed(2)),
    riskFreeRateAnnualPct: RISK_LIMITS.riskFreeRateAnnualPct,
    formulaNote: `Sharpe = (Ann. Return ${(annualisedReturn * 100).toFixed(2)}% - Rf ${RISK_LIMITS.riskFreeRateAnnualPct}%) / Ann. Vol ${(annualisedVol * 100).toFixed(2)}% across ${periodReturns.length} dated periods.`,
  };
}

/**
 * Deterministic cap-enforcing allocator.
 * Never allows single-position (>20%) or sector (>35%) caps to be exceeded;
 * trims excess weight into cash and logs rebalanceNotes.
 */
export function getPaperPortfolio(
  selectedEntityId?: string,
  shockAdjustmentPct = 0
): {
  positions: PortfolioPosition[];
  cashPct: number;
  cashInr: number;
  sectorExposures: Array<{ sector: string; pct: number; breachesCap: boolean }>;
  stressScenarios: StressScenario[];
  rebalanceNotes: string[];
  measuredSeriesMetrics: DatedPortfolioMetrics;
  assumptions: string[];
} {
  const entities = getEntities();

  const baseAllocations: Record<string, { pct: number; pnl: number; beta: number }> = {
    A17: { pct: 18, pnl: 2.4, beta: 1.08 },
    B04: { pct: 16, pnl: -1.3, beta: 0.78 },
    C12: { pct: 14, pnl: 0.8, beta: 1.24 },
  };

  const rebalanceNotes: string[] = [];
  const sectorTotals = new Map<string, number>();

  const positions: PortfolioPosition[] = entities.map((e) => {
    const base = baseAllocations[e.id] ?? { pct: 10, pnl: 0, beta: 1.0 };
    const requestedPct =
      selectedEntityId === e.id
        ? Math.max(0, base.pct + shockAdjustmentPct)
        : base.pct;

    // 1. Enforce single-position cap (20%)
    let enforcedPct = Math.min(requestedPct, RISK_LIMITS.maxSinglePositionPct);
    if (requestedPct > RISK_LIMITS.maxSinglePositionPct) {
      rebalanceNotes.push(
        `Capped ${e.displayName} from ${requestedPct}% to ${RISK_LIMITS.maxSinglePositionPct}% (single-position cap); excess moved to cash.`
      );
    }

    // 2. Enforce sector exposure cap (35%)
    const currentSectorPct = sectorTotals.get(e.sector) ?? 0;
    const remainingSectorRoom = Math.max(
      0,
      RISK_LIMITS.maxSectorExposurePct - currentSectorPct
    );
    if (enforcedPct > remainingSectorRoom) {
      rebalanceNotes.push(
        `Trimmed ${e.displayName} from ${enforcedPct}% to ${remainingSectorRoom}% to respect ${RISK_LIMITS.maxSectorExposurePct}% sector cap (${e.sector}).`
      );
      enforcedPct = remainingSectorRoom;
    }
    sectorTotals.set(e.sector, currentSectorPct + enforcedPct);

    return {
      entityId: e.id,
      displayName: e.displayName,
      sector: e.sector,
      allocationPct: enforcedPct,
      paperValueInr: Math.round((PAPER_CAPITAL_INR * enforcedPct) / 100),
      unrealizedPnlPct: base.pnl,
      betaEstimate: base.beta,
    };
  });

  const investedPct = positions.reduce((sum, p) => sum + p.allocationPct, 0);
  const cashPct = Math.max(0, 100 - investedPct);
  const cashInr = Math.round((PAPER_CAPITAL_INR * cashPct) / 100);

  const sectorExposures = Array.from(sectorTotals.entries()).map(([sector, pct]) => ({
    sector,
    pct,
    breachesCap: pct > RISK_LIMITS.maxSectorExposurePct,
  }));

  const weightedBeta = positions.reduce(
    (sum, p) => sum + (p.allocationPct / 100) * p.betaEstimate,
    0
  );

  const selectedPos =
    positions.find((p) => p.entityId === selectedEntityId) ?? positions[0];

  const stressScenarios: StressScenario[] = [
    {
      id: "STRESS-BENCH-15",
      name: "Broad Market -15% Correction (Illustrative)",
      nameHi: "बाज़ार में -15% की गिरावट (उदाहरणात्मक)",
      description:
        "Applies -15% market shock scaled by portfolio beta; cash buffer cushions drawdown.",
      estimatedPortfolioImpactPct: Number((-15 * weightedBeta).toFixed(2)),
      estimatedDrawdownPct: Number((15 * weightedBeta).toFixed(2)),
      breachesDrawdownLimit: 15 * weightedBeta > RISK_LIMITS.maxDrawdownLimitPct,
      formulaNote: `Impact = -15% × Portfolio Beta (${weightedBeta.toFixed(2)})`,
    },
    {
      id: "STRESS-ENTITY-25",
      name: `Selected-Entity -25% Shock (${selectedPos?.displayName ?? "Top Holding"})`,
      nameHi: `चयनित इकाई में -25% झटका (${selectedPos?.displayName ?? "प्रमुख होल्डिंग"})`,
      description:
        "Tests single-position concentration if the selected entity drops 25% while other holdings stay flat.",
      estimatedPortfolioImpactPct: Number(
        (-25 * ((selectedPos?.allocationPct ?? 18) / 100)).toFixed(2)
      ),
      estimatedDrawdownPct: Number(
        (25 * ((selectedPos?.allocationPct ?? 18) / 100)).toFixed(2)
      ),
      breachesDrawdownLimit:
        25 * ((selectedPos?.allocationPct ?? 18) / 100) >
        RISK_LIMITS.maxDrawdownLimitPct,
      formulaNote: `Impact = -25% × Position Weight (${selectedPos?.allocationPct ?? 18}%)`,
    },
    {
      id: "STRESS-VOL-SPIKE",
      name: "Severe -25% Market Drawdown (Tail Stress)",
      nameHi: "गंभीर -25% बाज़ार गिरावट (टेल स्ट्रेस)",
      description:
        "Stress test checking whether the 12% paper drawdown limit would be breached in a severe selloff.",
      estimatedPortfolioImpactPct: Number((-25 * weightedBeta).toFixed(2)),
      estimatedDrawdownPct: Number((25 * weightedBeta).toFixed(2)),
      breachesDrawdownLimit: 25 * weightedBeta > RISK_LIMITS.maxDrawdownLimitPct,
      formulaNote: `Impact = -25% × Portfolio Beta (${weightedBeta.toFixed(2)})`,
    },
  ];

  const measuredSeriesMetrics = computePortfolioSeriesMetrics(
    positions,
    entities,
    cashPct
  );

  return {
    positions,
    cashPct,
    cashInr,
    sectorExposures,
    stressScenarios,
    rebalanceNotes,
    measuredSeriesMetrics,
    assumptions: [
      "Paper portfolio only (₹1,00,000 virtual capital). Zero real money or brokerage connection.",
      `Educational risk defaults enforced in code: ${RISK_LIMITS.maxSinglePositionPct}% position cap, ${RISK_LIMITS.maxSectorExposurePct}% sector cap, ${RISK_LIMITS.maxDrawdownLimitPct}% drawdown limit.`,
      `Sharpe assumes ${RISK_LIMITS.riskFreeRateAnnualPct}% annual risk-free rate and is computed from aligned dated priceSeries.`,
      "Stress scenarios are illustrative beta/weight projections, not guaranteed future losses.",
    ],
  };
}

function estimateBetaFromSeries(series: PricePoint[]): number {
  if (series.length < 10) return 1.0;
  const stockRets: number[] = [];
  const benchRets: number[] = [];
  for (let i = 1; i < series.length; i++) {
    const p0 = series[i - 1];
    const p1 = series[i];
    if (p0.close > 0 && p0.benchmark > 0) {
      stockRets.push((p1.close - p0.close) / p0.close);
      benchRets.push((p1.benchmark - p0.benchmark) / p0.benchmark);
    }
  }
  if (stockRets.length < 5) return 1.0;
  const meanS = stockRets.reduce((a, b) => a + b, 0) / stockRets.length;
  const meanB = benchRets.reduce((a, b) => a + b, 0) / benchRets.length;
  let cov = 0;
  let varB = 0;
  for (let i = 0; i < stockRets.length; i++) {
    cov += (stockRets[i] - meanS) * (benchRets[i] - meanB);
    varB += (benchRets[i] - meanB) ** 2;
  }
  if (varB <= 1e-9) return 1.0;
  return Number(Math.max(0.3, Math.min(2.5, cov / varB)).toFixed(2));
}

/**
 * Live-mode paper portfolio builder.
 * Uses ONLY the selected live symbol and its live provider priceSeries.
 * Never includes synthetic entities (A17/B04/C12).
 */
export function buildLivePaperPortfolio(
  market: NormalizedMarketRecord,
  shockAdjustmentPct = 0
): PortfolioResponseDTO {
  const rebalanceNotes: string[] = [];
  const basePct = 18;
  const requestedPct = Math.max(0, basePct + shockAdjustmentPct);

  let enforcedPct = Math.min(requestedPct, RISK_LIMITS.maxSinglePositionPct);
  if (requestedPct > RISK_LIMITS.maxSinglePositionPct) {
    rebalanceNotes.push(
      `Capped ${market.symbol} from ${requestedPct}% to ${RISK_LIMITS.maxSinglePositionPct}% (single-position cap); excess moved to cash.`
    );
  }
  if (enforcedPct > RISK_LIMITS.maxSectorExposurePct) {
    enforcedPct = RISK_LIMITS.maxSectorExposurePct;
  }

  const cashPct = Math.max(0, 100 - enforcedPct);
  const cashInr = Math.round((PAPER_CAPITAL_INR * cashPct) / 100);
  const betaEstimate = estimateBetaFromSeries(market.priceSeries);
  const sectorLabel = `Live ${market.exchange} Single-Equity (${market.symbol})`;

  const position: PortfolioPosition = {
    entityId: market.entityId,
    displayName: `${market.symbol} (${market.exchange})`,
    sector: sectorLabel,
    allocationPct: enforcedPct,
    paperValueInr: Math.round((PAPER_CAPITAL_INR * enforcedPct) / 100),
    unrealizedPnlPct: market.priceChangePct ?? 0,
    betaEstimate,
  };

  const liveEntityWrapper: EntityProfile = {
    id: market.entityId,
    displayName: position.displayName,
    sector: sectorLabel,
    sectorHi: sectorLabel,
    summary: "",
    summaryHi: "",
    lastPrice: market.lastPrice ?? 0,
    priceChangePct: market.priceChangePct ?? 0,
    benchmarkChangePct: 0,
    volatility30dPct: market.volatility30dPct ?? 0,
    priceSeries: market.priceSeries,
  };

  const measuredSeriesMetrics =
    market.priceSeries.length >= 5
      ? computePortfolioSeriesMetrics([position], [liveEntityWrapper], cashPct)
      : {
          available: false,
          periodsCount: market.priceSeries.length,
          portfolioReturnPct: null,
          benchmarkReturnPct: null,
          annualisedVolatilityPct: null,
          sharpeRatio: null,
          maxDrawdownPct: null,
          riskFreeRateAnnualPct: RISK_LIMITS.riskFreeRateAnnualPct,
          formulaNote:
            "Sharpe = (Annualised Return - Risk-Free Rate) / Annualised Volatility",
          unavailableReason: `Insufficient live series (${market.priceSeries.length} bars < 5 required).`,
        };

  const weightedBeta = (enforcedPct / 100) * betaEstimate;
  const stressScenarios: StressScenario[] = [
    {
      id: "STRESS-LIVE-BENCH-15",
      name: "Broad Market -15% Correction (Illustrative)",
      nameHi: "बाज़ार में -15% की गिरावट (उदाहरणात्मक)",
      description: `Applies -15% market shock scaled by ${market.symbol} portfolio beta (${weightedBeta.toFixed(2)}); ${cashPct}% cash cushions drawdown.`,
      estimatedPortfolioImpactPct: Number((-15 * weightedBeta).toFixed(2)),
      estimatedDrawdownPct: Number((15 * weightedBeta).toFixed(2)),
      breachesDrawdownLimit: 15 * weightedBeta > RISK_LIMITS.maxDrawdownLimitPct,
      formulaNote: `Impact = -15% × Portfolio Beta (${weightedBeta.toFixed(2)})`,
    },
    {
      id: "STRESS-LIVE-ENTITY-25",
      name: `Selected-Symbol -25% Shock (${market.symbol})`,
      nameHi: `चयनित शेयर में -25% झटका (${market.symbol})`,
      description: `Tests single-stock concentration if ${market.symbol} drops 25% while ${cashPct}% cash remains intact.`,
      estimatedPortfolioImpactPct: Number(
        (-25 * (enforcedPct / 100)).toFixed(2)
      ),
      estimatedDrawdownPct: Number((25 * (enforcedPct / 100)).toFixed(2)),
      breachesDrawdownLimit:
        25 * (enforcedPct / 100) > RISK_LIMITS.maxDrawdownLimitPct,
      formulaNote: `Impact = -25% × Position Weight (${enforcedPct}%)`,
    },
    {
      id: "STRESS-LIVE-TAIL-25",
      name: "Severe -25% Market Drawdown (Tail Stress)",
      nameHi: "गंभीर -25% बाज़ार गिरावट (टेल स्ट्रेस)",
      description:
        "Checks whether the 12% paper drawdown guardrail would be breached in a severe selloff.",
      estimatedPortfolioImpactPct: Number((-25 * weightedBeta).toFixed(2)),
      estimatedDrawdownPct: Number((25 * weightedBeta).toFixed(2)),
      breachesDrawdownLimit: 25 * weightedBeta > RISK_LIMITS.maxDrawdownLimitPct,
      formulaNote: `Impact = -25% × Portfolio Beta (${weightedBeta.toFixed(2)})`,
    },
  ];

  return {
    portfolioMode: "LIVE_PROVIDER",
    providerName: market.providerName,
    paperCapitalInr: PAPER_CAPITAL_INR,
    policy: RISK_LIMITS,
    positions: [position],
    cashPct,
    cashInr,
    sectorExposures: [
      {
        sector: sectorLabel,
        pct: enforcedPct,
        breachesCap: enforcedPct > RISK_LIMITS.maxSectorExposurePct,
      },
    ],
    stressScenarios,
    rebalanceNotes,
    measuredSeriesMetrics,
    assumptions: [
      `Live paper portfolio constructed ONLY from ${market.symbol} (${market.providerName}, ${market.dataDelayStatus}) + ${cashPct}% cash.`,
      `Default illustrative allocation is ${basePct}% (capped at ${RISK_LIMITS.maxSinglePositionPct}%) so no synthetic demo entities are included.`,
      `Beta (${betaEstimate.toFixed(2)}) and Sharpe/Drawdown are computed from ${market.priceSeries.length} live dated bars vs ^NSEI (Rf=${RISK_LIMITS.riskFreeRateAnnualPct}%).`,
      "Paper portfolio only (₹1,00,000 virtual capital). No real trades or brokerage connection.",
    ],
  };
}

/**
 * 8-symbol liquid NSE universe across 5 distinct sectors for multi-stock paper portfolio allocation.
 */
export const LIVE_PORTFOLIO_UNIVERSE: ReadonlyArray<{
  symbol: string;
  sector: string;
}> = [
  { symbol: "RELIANCE", sector: "Energy & Telecom" },
  { symbol: "TCS", sector: "Information Technology" },
  { symbol: "INFY", sector: "Information Technology" },
  { symbol: "HDFCBANK", sector: "Financial Services" },
  { symbol: "ICICIBANK", sector: "Financial Services" },
  { symbol: "ITC", sector: "Consumer Staples" },
  { symbol: "SUNPHARMA", sector: "Healthcare" },
  { symbol: "LT", sector: "Industrials" },
];

/**
 * Multi-stock live paper portfolio allocator.
 * - Fetches live NSE MCP history for the 8-symbol universe (+ selected symbol if outside it),
 *   tolerating per-symbol failures (never fabricating data).
 * - Allocates proportionally to forecast edge / inverse volatility (~80% target equity, 20% cash buffer).
 * - Enforces 20% single-position cap, 35% sector cap, and 12% drawdown guardrail in code.
 */
export async function buildMultiStockLivePortfolio(
  selectedMarket: NormalizedMarketRecord,
  shockAdjustmentPct = 0,
  provider: LiveProviderId = "nse_mcp",
  universeFetcher?: (symbol: string) => Promise<NormalizedMarketRecord>
): Promise<PortfolioResponseDTO> {
  const rebalanceNotes: string[] = [];
  const unavailableSymbols: string[] = [];

  const sectorBySymbol = new Map<string, string>(
    LIVE_PORTFOLIO_UNIVERSE.map((u) => [u.symbol, u.sector])
  );
  const targetSymbols = Array.from(
    new Set([
      selectedMarket.symbol.toUpperCase(),
      ...LIVE_PORTFOLIO_UNIVERSE.map((u) => u.symbol),
    ])
  );

  const fetcher =
    universeFetcher ??
    ((sym: string) => fetchNormalizedMarketData(sym, "live", provider));

  const records = await Promise.all(
    targetSymbols.map(async (sym) => {
      if (sym === selectedMarket.symbol.toUpperCase()) {
        return { sym, record: selectedMarket };
      }
      try {
        const rec = await fetcher(sym);
        return { sym, record: rec };
      } catch {
        return { sym, record: null };
      }
    })
  );

  const validRecords: Array<{
    symbol: string;
    sector: string;
    record: NormalizedMarketRecord;
    score: number;
    beta: number;
  }> = [];

  for (const item of records) {
    const rec = item.record;
    if (!rec || rec.providerStatus !== "OK" || rec.priceSeries.length < 5) {
      unavailableSymbols.push(item.sym);
      continue;
    }
    const quant = computeQuantitativeForecast({
      priceSeries: rec.priceSeries,
      cutoffIso: rec.dataTimestamp,
      volatilityPct: rec.volatility30dPct,
      verifiedBullCount: 0,
      verifiedBearCount: 0,
    });
    const vol = Math.max(12, rec.volatility30dPct ?? 22);
    const edge = Math.max(0.05, (quant.probabilityPct - 25) / 100);
    const score = edge / (vol / 100);
    validRecords.push({
      symbol: item.sym,
      sector: sectorBySymbol.get(item.sym) ?? `NSE Equity (${item.sym})`,
      record: rec,
      score,
      beta: estimateBetaFromSeries(rec.priceSeries),
    });
  }

  if (unavailableSymbols.length > 0) {
    rebalanceNotes.push(
      `Unavailable symbols excluded (no fabricated data): ${unavailableSymbols.join(", ")}.`
    );
  }

  if (validRecords.length <= 1) {
    return buildLivePaperPortfolio(selectedMarket, shockAdjustmentPct);
  }

  const totalScore = validRecords.reduce((acc, r) => acc + r.score, 0);
  const targetEquityPct = 80;
  const rawWeights = new Map<string, number>();

  for (const item of validRecords) {
    let w = totalScore > 0 ? (item.score / totalScore) * targetEquityPct : 10;
    if (item.symbol === selectedMarket.symbol.toUpperCase()) {
      w = Math.max(0, w + shockAdjustmentPct);
    }
    rawWeights.set(item.symbol, Number(w.toFixed(2)));
  }

  // 1. Enforce 20% single-position cap
  for (const item of validRecords) {
    const w = rawWeights.get(item.symbol) ?? 0;
    if (w > RISK_LIMITS.maxSinglePositionPct) {
      rawWeights.set(item.symbol, RISK_LIMITS.maxSinglePositionPct);
      rebalanceNotes.push(
        `Capped ${item.symbol} from ${w.toFixed(1)}% to ${RISK_LIMITS.maxSinglePositionPct}% (single-position cap); excess moved to cash.`
      );
    }
  }

  // 2. Enforce 35% sector exposure cap
  const sectorTotals = new Map<string, number>();
  for (const item of validRecords) {
    const w = rawWeights.get(item.symbol) ?? 0;
    sectorTotals.set(item.sector, (sectorTotals.get(item.sector) ?? 0) + w);
  }
  for (const [sector, sum] of sectorTotals.entries()) {
    if (sum > RISK_LIMITS.maxSectorExposurePct) {
      const scale = RISK_LIMITS.maxSectorExposurePct / sum;
      for (const item of validRecords) {
        if (item.sector === sector) {
          rawWeights.set(
            item.symbol,
            Number(((rawWeights.get(item.symbol) ?? 0) * scale).toFixed(2))
          );
        }
      }
      rebalanceNotes.push(
        `Trimmed sector "${sector}" from ${sum.toFixed(1)}% to ${RISK_LIMITS.maxSectorExposurePct}% (sector cap); excess moved to cash.`
      );
    }
  }

  const buildPositionsAndMetrics = (weights: Map<string, number>) => {
    const positions: PortfolioPosition[] = validRecords.map((item) => {
      const alloc = Number((weights.get(item.symbol) ?? 0).toFixed(2));
      return {
        entityId: item.symbol,
        displayName: `${item.symbol} (${item.record.exchange})`,
        sector: item.sector,
        allocationPct: alloc,
        paperValueInr: Math.round((PAPER_CAPITAL_INR * alloc) / 100),
        unrealizedPnlPct: item.record.priceChangePct ?? 0,
        betaEstimate: item.beta,
      };
    });
    const totalEquity = positions.reduce((acc, p) => acc + p.allocationPct, 0);
    const cashPct = Number(Math.max(0, 100 - totalEquity).toFixed(2));
    const entityWrappers: EntityProfile[] = validRecords.map((item) => ({
      id: item.symbol,
      displayName: item.symbol,
      sector: item.sector,
      sectorHi: item.sector,
      summary: "",
      summaryHi: "",
      lastPrice: item.record.lastPrice ?? 0,
      priceChangePct: item.record.priceChangePct ?? 0,
      benchmarkChangePct: 0,
      volatility30dPct: item.record.volatility30dPct ?? 0,
      priceSeries: item.record.priceSeries,
    }));
    const metrics = computePortfolioSeriesMetrics(
      positions,
      entityWrappers,
      cashPct
    );
    return { positions, cashPct, metrics };
  };

  let { positions, cashPct, metrics } = buildPositionsAndMetrics(rawWeights);

  // 3. Enforce 12% historical drawdown guardrail if breached
  if (
    metrics.available &&
    metrics.maxDrawdownPct !== null &&
    Math.abs(metrics.maxDrawdownPct) > RISK_LIMITS.maxDrawdownLimitPct
  ) {
    const ddScale =
      RISK_LIMITS.maxDrawdownLimitPct / Math.abs(metrics.maxDrawdownPct);
    for (const item of validRecords) {
      rawWeights.set(
        item.symbol,
        Number(((rawWeights.get(item.symbol) ?? 0) * ddScale).toFixed(2))
      );
    }
    ({ positions, cashPct, metrics } = buildPositionsAndMetrics(rawWeights));
    rebalanceNotes.push(
      `Scaled equity weights by ${ddScale.toFixed(2)}x to keep historical drawdown within ${RISK_LIMITS.maxDrawdownLimitPct}% guardrail.`
    );
  }

  const finalSectorTotals = new Map<string, number>();
  for (const p of positions) {
    finalSectorTotals.set(
      p.sector,
      Number(((finalSectorTotals.get(p.sector) ?? 0) + p.allocationPct).toFixed(2))
    );
  }
  const sectorExposures = Array.from(finalSectorTotals.entries()).map(
    ([sector, pct]) => ({
      sector,
      pct,
      breachesCap: pct > RISK_LIMITS.maxSectorExposurePct,
    })
  );

  const selectedPos =
    positions.find((p) => p.entityId === selectedMarket.symbol.toUpperCase()) ??
    positions[0];
  const weightedBeta = positions.reduce(
    (acc, p) => acc + (p.allocationPct / 100) * p.betaEstimate,
    0
  );
  const cashInr = Math.round((PAPER_CAPITAL_INR * cashPct) / 100);

  const stressScenarios: StressScenario[] = [
    {
      id: "STRESS-LIVE-BENCH-15",
      name: "Broad Market -15% Correction (Illustrative)",
      nameHi: "बाज़ार में -15% की गिरावट (उदाहरणात्मक)",
      description: `Applies -15% market shock scaled by portfolio weighted beta (${weightedBeta.toFixed(2)}); ${cashPct}% cash cushions drawdown.`,
      estimatedPortfolioImpactPct: Number((-15 * weightedBeta).toFixed(2)),
      estimatedDrawdownPct: Number((15 * weightedBeta).toFixed(2)),
      breachesDrawdownLimit: 15 * weightedBeta > RISK_LIMITS.maxDrawdownLimitPct,
      formulaNote: `Impact = -15% × Portfolio Beta (${weightedBeta.toFixed(2)})`,
    },
    {
      id: "STRESS-LIVE-ENTITY-25",
      name: `Selected-Symbol -25% Shock (${selectedPos.entityId})`,
      nameHi: `चयनित शेयर में -25% झटका (${selectedPos.entityId})`,
      description: `Tests single-stock concentration if ${selectedPos.entityId} drops 25% while other holdings and ${cashPct}% cash hold.`,
      estimatedPortfolioImpactPct: Number(
        (-25 * (selectedPos.allocationPct / 100)).toFixed(2)
      ),
      estimatedDrawdownPct: Number(
        (25 * (selectedPos.allocationPct / 100)).toFixed(2)
      ),
      breachesDrawdownLimit:
        25 * (selectedPos.allocationPct / 100) > RISK_LIMITS.maxDrawdownLimitPct,
      formulaNote: `Impact = -25% × Position Weight (${selectedPos.allocationPct}%)`,
    },
    {
      id: "STRESS-LIVE-TAIL-25",
      name: "Severe -25% Market Drawdown (Tail Stress)",
      nameHi: "गंभीर -25% बाज़ार गिरावट (टेल स्ट्रेस)",
      description:
        "Checks whether the 12% paper drawdown guardrail would be breached in a severe selloff.",
      estimatedPortfolioImpactPct: Number((-25 * weightedBeta).toFixed(2)),
      estimatedDrawdownPct: Number((25 * weightedBeta).toFixed(2)),
      breachesDrawdownLimit: 25 * weightedBeta > RISK_LIMITS.maxDrawdownLimitPct,
      formulaNote: `Impact = -25% × Portfolio Beta (${weightedBeta.toFixed(2)})`,
    },
  ];

  return {
    portfolioMode: "LIVE_PROVIDER",
    providerName: selectedMarket.providerName,
    paperCapitalInr: PAPER_CAPITAL_INR,
    policy: RISK_LIMITS,
    positions,
    cashPct,
    cashInr,
    sectorExposures,
    stressScenarios,
    rebalanceNotes,
    measuredSeriesMetrics: metrics,
    assumptions: [
      `Multi-stock live paper portfolio across ${positions.length} NSE symbols (${selectedMarket.providerName}, ${selectedMarket.dataDelayStatus}) + ${cashPct}% cash.`,
      "Weights allocated by quantitative forecast edge / inverse 30D volatility, then capped at 20% single position, 35% sector, and 12% drawdown guardrail.",
      `Sharpe and max drawdown computed from ${metrics.periodsCount} aligned dated EOD bars vs ^NSEI (Rf=${RISK_LIMITS.riskFreeRateAnnualPct}%).`,
      "Paper portfolio only (₹1,00,000 virtual capital). Education only; not investment advice.",
    ],
  };
}
