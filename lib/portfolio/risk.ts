import { getEntities } from "@/lib/data/dataset-loader";
import { NormalizedMarketRecord } from "@/lib/data/market-provider";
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
