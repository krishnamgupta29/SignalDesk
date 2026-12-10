import { PricePoint, SealedOutcomeSample } from "@/lib/types";

export interface BrierSummary {
  sampleCount: number;
  brierScore: number | null;
  baselineCoinFlipScore: number;
  isSyntheticSample: boolean;
  calibrationStatus:
    | "SYNTHETIC_ILLUSTRATION_ONLY"
    | "NOT_ENOUGH_OUTCOMES"
    | "EVALUATED";
  interpretation: string;
  interpretationHi: string;
}

export interface QuantitativeForecastOutput {
  probabilityPct: number;
  uncertaintyBandPct: number;
  evidenceStrength: "Low" | "Moderate" | "High";
  calibrationStatus: "UNCALIBRATED_BASELINE" | "INSUFFICIENT_HISTORY";
  splitAnomalyDetected: boolean;
  dataWindow: string;
  methodNote: string;
  featuresUsed: {
    pricePointsCount: number;
    returnSpreadPct: number | null;
    volatilityPct: number | null;
    verifiedBullCount: number;
    verifiedBearCount: number;
  };
}

/**
 * Detects a suspected split/bonus or extreme price discontinuity (>35% single bar).
 * Returns true when found; callers should withhold or flag metrics.
 */
export function detectUnadjustedSplitOrBonusJump(
  bars: PricePoint[]
): boolean {
  for (let i = 1; i < bars.length; i++) {
    const prev = bars[i - 1].close;
    const curr = bars[i].close;
    if (prev > 0 && Math.abs((curr - prev) / prev) > 0.35) {
      return true;
    }
  }
  return false;
}

export interface RollingBacktestSummary {
  resolvedCount: number;
  horizonBars: number;
  brierScore: number | null;
  baselineCoinFlipScore: number;
  calibrationStatus: "NOT_ENOUGH_OUTCOMES" | "HISTORICAL_REPLAY_ONLY";
  isHistoricalReplay: true;
  note: string;
}

/**
 * Price-only rolling-origin replay. Each probability uses only trailing
 * price/benchmark bars available at its cutoff; outcomes use the next horizon.
 * This does not calibrate the full live pipeline because archived point-in-time
 * filings/news and live agent forecasts are not available.
 */
export function evaluateRollingOriginBacktest(
  bars: PricePoint[],
  horizonBars = 20
): RollingBacktestSummary {
  const orderedBars = bars
    .filter(
      (bar) =>
        Number.isFinite(Date.parse(bar.date)) &&
        Number.isFinite(bar.close) &&
        bar.close > 0 &&
        Number.isFinite(bar.benchmark) &&
        bar.benchmark > 0
    )
    .slice()
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  if (!Number.isInteger(horizonBars) || horizonBars < 1) {
    throw new Error("Historical replay horizon must be a positive integer.");
  }

  if (orderedBars.length < 5 + horizonBars) {
    return {
      resolvedCount: 0,
      horizonBars,
      brierScore: null,
      baselineCoinFlipScore: 0.25,
      calibrationStatus: "NOT_ENOUGH_OUTCOMES",
      isHistoricalReplay: true,
      note: "Not enough outcomes for a " + horizonBars + "-trading-session price-only replay (need at least " + (5 + horizonBars) + " valid bars; found " + orderedBars.length + ").",
    };
  }

  const pairs: Array<{ p: number; o: 0 | 1 }> = [];
  for (let t = 4; t + horizonBars < orderedBars.length; t++) {
    // Match live history: roughly 3 months / 63 sessions.
    const window = orderedBars.slice(Math.max(0, t - 62), t + 1);
    const futureWindow = orderedBars.slice(t + 1, t + horizonBars + 1);

    // Do not score windows distorted by an unadjusted split/bonus-like jump.
    if (
      detectUnadjustedSplitOrBonusJump(window) ||
      detectUnadjustedSplitOrBonusJump(futureWindow)
    ) {
      continue;
    }

    const first = window[0];
    const last = window[window.length - 1];
    const spreadPct =
      ((last.close - first.close) / first.close -
        (last.benchmark - first.benchmark) / first.benchmark) *
      100;

    const logReturns: number[] = [];
    for (let i = 1; i < window.length; i++) {
      logReturns.push(Math.log(window[i].close / window[i - 1].close));
    }
    const mean =
      logReturns.reduce((sum, value) => sum + value, 0) /
      Math.max(1, logReturns.length);
    const variance =
      logReturns.length > 1
        ? logReturns.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
          (logReturns.length - 1)
        : 0;
    const volatilityPct = Math.sqrt(variance) * Math.sqrt(252) * 100;
    const z = 0.06 * spreadPct - Math.max(0, volatilityPct - 22) * 0.02;
    const rawProbability = 1 / (1 + Math.exp(-z));
    const probability = Math.max(
      0.15,
      Math.min(0.85, Math.round(rawProbability * 100) / 100)
    );

    const outcomeBar = orderedBars[t + horizonBars];
    const futureSpread =
      (outcomeBar.close - last.close) / last.close -
      (outcomeBar.benchmark - last.benchmark) / last.benchmark;
    pairs.push({ p: probability, o: futureSpread > 0 ? 1 : 0 });
  }

  if (pairs.length < 20) {
    return {
      resolvedCount: pairs.length,
      horizonBars,
      brierScore: null,
      baselineCoinFlipScore: 0.25,
      calibrationStatus: "NOT_ENOUGH_OUTCOMES",
      isHistoricalReplay: true,
      note: "Not enough eligible price-only replay windows to report Brier score (" + pairs.length + " < 20). This replay is not calibration of the live multi-agent pipeline.",
    };
  }

  const brierScore = Number(
    (
      pairs.reduce((sum, pair) => sum + (pair.p - pair.o) ** 2, 0) /
      pairs.length
    ).toFixed(4)
  );

  return {
    resolvedCount: pairs.length,
    horizonBars,
    brierScore,
    baselineCoinFlipScore: 0.25,
    calibrationStatus: "HISTORICAL_REPLAY_ONLY",
    isHistoricalReplay: true,
    note: "Price-only historical rolling-origin replay (" + horizonBars + " trading-session horizon): Brier " + brierScore + " across " + pairs.length + " eligible windows vs 0.25 50/50 baseline. This is not calibration of live-committed or full multi-agent forecasts; split/bonus-like discontinuity windows are excluded.",
  };
}
/**
 * Transparent quantitative forecasting model for 20 trading sessions (~4 calendar weeks).
 * Never invented by an LLM. Uses only data <= cutoff.
 */
export function computeQuantitativeForecast(params: {
  priceSeries: PricePoint[];
  cutoffIso: string;
  volatilityPct: number | null;
  verifiedBullCount: number;
  verifiedBearCount: number;
}): QuantitativeForecastOutput {
  const cutoffMs = Date.parse(params.cutoffIso);
  const eligibleBars = params.priceSeries.filter((p) => {
    const t = Date.parse(p.date);
    return !Number.isNaN(t) && (Number.isNaN(cutoffMs) || t <= cutoffMs);
  });

  if (eligibleBars.length < 5) {
    return {
      probabilityPct: 50,
      uncertaintyBandPct: 25,
      evidenceStrength: "Low",
      calibrationStatus: "INSUFFICIENT_HISTORY",
      splitAnomalyDetected: false,
      dataWindow: "Insufficient bars (< 5)",
      methodNote:
        "Insufficient price history (< 5 eligible bars <= cutoff). Returning uncalibrated 50% (±25%) baseline.",
      featuresUsed: {
        pricePointsCount: eligibleBars.length,
        returnSpreadPct: null,
        volatilityPct: params.volatilityPct,
        verifiedBullCount: params.verifiedBullCount,
        verifiedBearCount: params.verifiedBearCount,
      },
    };
  }

  const splitAnomalyDetected = detectUnadjustedSplitOrBonusJump(eligibleBars);
  const dataWindow = `${eligibleBars[0].date} to ${eligibleBars[eligibleBars.length - 1].date} (${eligibleBars.length} bars)`;

  if (splitAnomalyDetected) {
    return {
      probabilityPct: 50,
      uncertaintyBandPct: 25,
      evidenceStrength: "Low",
      calibrationStatus: "INSUFFICIENT_HISTORY",
      splitAnomalyDetected: true,
      dataWindow,
      methodNote:
        "Detected >35% single-bar jump (possible unadjusted split/bonus); excluded affected return window and reverted to uncalibrated 50% (±25%) baseline.",
      featuresUsed: {
        pricePointsCount: eligibleBars.length,
        returnSpreadPct: null,
        volatilityPct: params.volatilityPct,
        verifiedBullCount: params.verifiedBullCount,
        verifiedBearCount: params.verifiedBearCount,
      },
    };
  }

  const first = eligibleBars[0];
  const last = eligibleBars[eligibleBars.length - 1];
  const entityRetPct =
    first.close > 0 ? ((last.close - first.close) / first.close) * 100 : 0;
  const benchRetPct =
    first.benchmark > 0
      ? ((last.benchmark - first.benchmark) / first.benchmark) * 100
      : 0;
  const returnSpreadPct = Number((entityRetPct - benchRetPct).toFixed(2));

  const evidenceBalance = params.verifiedBullCount - params.verifiedBearCount;
  const vol = params.volatilityPct ?? 22;
  const volPenalty = Math.max(0, vol - 22) * 0.02;

  // Logistic scoring: bounded [15%, 85%] to prevent overconfidence
  const z = 0.06 * returnSpreadPct + 0.16 * evidenceBalance - volPenalty;
  const prob = 1 / (1 + Math.exp(-z));
  const probabilityPct = Math.max(15, Math.min(85, Math.round(prob * 100)));

  const totalVerified = params.verifiedBullCount + params.verifiedBearCount;
  const uncertaintyBandPct =
    totalVerified >= 5 && eligibleBars.length >= 7
      ? 13
      : totalVerified >= 3
        ? 16
        : 20;

  const evidenceStrength: "Low" | "Moderate" | "High" =
    totalVerified >= 5 && eligibleBars.length >= 7
      ? "High"
      : totalVerified >= 3
        ? "Moderate"
        : "Low";

  return {
    probabilityPct,
    uncertaintyBandPct,
    evidenceStrength,
    calibrationStatus: "UNCALIBRATED_BASELINE",
    splitAnomalyDetected: false,
    dataWindow,
    methodNote: `Quantitative logistic model over ${dataWindow} (spread=${returnSpreadPct}%, bull=${params.verifiedBullCount}, bear=${params.verifiedBearCount}, vol=${vol.toFixed(1)}%). Uncalibrated until resolved out-of-sample outcomes >= 20.`,
    featuresUsed: {
      pricePointsCount: eligibleBars.length,
      returnSpreadPct,
      volatilityPct: vol,
      verifiedBullCount: params.verifiedBullCount,
      verifiedBearCount: params.verifiedBearCount,
    },
  };
}

/**
 * Computes Brier Score: BS = (1/N) * sum((p_i - o_i)^2)
 * Excludes synthetic samples from live calibration claims and requires N >= 20
 * before reporting an evaluated calibration status.
 */
export function computeBrierScore(samples: SealedOutcomeSample[]): BrierSummary {
  const liveSamples = samples.filter((s) => !s.isSyntheticIllustration);

  if (liveSamples.length === 0 && samples.length > 0) {
    const sumSq = samples.reduce((acc, s) => {
      const p = Math.min(1, Math.max(0, s.predictedProb));
      const diff = p - s.actualOutcome;
      return acc + diff * diff;
    }, 0);
    const brierScore = Number((sumSq / samples.length).toFixed(4));

    return {
      sampleCount: samples.length,
      brierScore,
      baselineCoinFlipScore: 0.25,
      isSyntheticSample: true,
      calibrationStatus: "SYNTHETIC_ILLUSTRATION_ONLY",
      interpretation: `Illustrative synthetic Brier score (${brierScore}) across ${samples.length} demo samples. Excluded from live calibration; not enough real outcomes.`,
      interpretationHi: `${samples.length} डेमो नमूनों पर केवल उदाहरणात्मक सिंथेटिक ब्रियर स्कोर (${brierScore})। वास्तविक कैलिब्रेशन के लिए पर्याप्त परिणाम उपलब्ध नहीं हैं।`,
    };
  }

  if (liveSamples.length === 0) {
    return {
      sampleCount: 0,
      brierScore: null,
      baselineCoinFlipScore: 0.25,
      isSyntheticSample: false,
      calibrationStatus: "NOT_ENOUGH_OUTCOMES",
      interpretation:
        "Not enough outcomes (0 completed non-synthetic forecast/outcome pairs). Calibration pending.",
      interpretationHi:
        "पर्याप्त परिणाम उपलब्ध नहीं हैं (0 पूर्ण गैर-सिंथेटिक पूर्वानुमान)। कैलिब्रेशन लंबित है।",
    };
  }

  const sumSq = liveSamples.reduce((acc, s) => {
    const p = Math.min(1, Math.max(0, s.predictedProb));
    const diff = p - s.actualOutcome;
    return acc + diff * diff;
  }, 0);

  const brierScore = Number((sumSq / liveSamples.length).toFixed(4));
  const enoughSamples = liveSamples.length >= 20;

  return {
    sampleCount: liveSamples.length,
    brierScore,
    baselineCoinFlipScore: 0.25,
    isSyntheticSample: false,
    calibrationStatus: enoughSamples ? "EVALUATED" : "NOT_ENOUGH_OUTCOMES",
    interpretation: enoughSamples
      ? `Evaluated Brier score of ${brierScore} across ${liveSamples.length} completed out-of-sample outcomes (0.25 = 50/50 baseline).`
      : `Preliminary Brier score of ${brierScore} across ${liveSamples.length} outcomes (< 20 required); not enough outcomes to claim calibration.`,
    interpretationHi: enoughSamples
      ? `${liveSamples.length} वास्तविक परिणामों पर ब्रियर स्कोर ${brierScore} (0.25 = 50/50 बेसलाइन)।`
      : `${liveSamples.length} परिणामों पर प्रारंभिक ब्रियर स्कोर ${brierScore} (< 20 आवश्यक); कैलिब्रेशन दावा करने के लिए पर्याप्त नहीं।`,
  };
}
