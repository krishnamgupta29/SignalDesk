import { createHash } from "crypto";
import {
  computeBrierScore,
  computeQuantitativeForecast,
  evaluateRollingOriginBacktest,
} from "@/lib/analysis/forecast";
import { runIntegrityAnalyst } from "@/lib/analysis/integrity";
import { verifyLiveShockAgainstNseMcp } from "@/lib/analysis/live-shock-verifier";
import {
  LLMRuntimeMetadata,
  MultiAgentLLMResult,
  runMultiAgentWithOptionalLLM,
} from "@/lib/analysis/llm-provider";
import {
  fetchNormalizedMarketData,
  getDatasetMetadata,
  getDocumentsForEntity,
  getEntityById,
  getSealedOutcomesForDemo,
  resolvePassageForEntity,
} from "@/lib/data/dataset-loader";
import { NormalizedMarketRecord } from "@/lib/data/market-provider";
import { DATA_POLICY, DataSourceMode } from "@/lib/data/provider-policy";
import { fetchLiveResearchSources } from "@/lib/data/providers/research-sources";
import {
  AnalysisResult,
  EntityProfile,
  ForecastSnapshot,
  PricePoint,
  SourceCoverageItem,
  SourceDocument,
  StructuredClaim,
} from "@/lib/types";

/**
 * Distinct Bull Analyst categorised signals: growth, margin expansion, deleveraging,
 * guidance/beats, order wins, governance strength, and relative price outperformance.
 */
const BULL_PATTERNS: RegExp[] = [
  // Growth & capacity
  /\b(rose|grew|growth|expansion|commissioned|capacity|utilisation|improved|recovery|surplus)\b/i,
  // Margin expansion & deleveraging
  /\b(margin\s+expansion|lowered\s+unit\s+debt|deleverag|debt\s+reduction|free\s+cash\s+flow)\b/i,
  // Order wins & guidance beat
  /\b(new\s+retail|order\s+book|order\s+win|contract\s+win|contracts|backlog|beat|raised\s+guidance)\b/i,
  // Governance & relative price strength
  /\b(outperformed\s+nifty|contained\s+30d\s+dispersion|near\s+3m\s+high|positive\s+5d\s+momentum|board\s+approved\s+buyback)\b/i,
];

/**
 * Distinct Bear Analyst categorised signals: margin squeeze, leverage/debt, guidance cuts,
 * regulatory/litigation, governance concerns, and relative price underperformance.
 */
const BEAR_PATTERNS: RegExp[] = [
  // Margin & cost pressure
  /\b(narrowed|compressed|compress|lag|inflation|margin\s+squeeze|input\s+cost|destocking|pricing\s+pressure|pass-through\s+lag|lease\s+amortisation|fx\s+risk|export\s+realisation)\b/i,
  // Debt & leverage
  /\b(higher\s+leverage|debt\s+burden|interest\s+coverage\s+fell|working\s+capital\s+strain|borrowing\s+cost)\b/i,
  // Guidance cut & competitive / demand headwind
  /\b(cut\s+guidance|missed\s+estimates|demand\s+slowdown|competing|competition|market\s+share\s+loss|downgrade|delay|limit\s+near-term)\b/i,
  // Regulatory, governance & litigation
  /\b(penalty|regulatory\s+penalty|sebi\s+notice|show[- ]cause|litigation|lawsuit|auditor\s+resign|promoter\s+pledge|governance\s+concern)\b/i,
  // Relative price weakness & volatility risk
  /\b(underperformed\s+nifty|elevated\s+annualised\s+volatility|below\s+3m\s+high|downside\s+drawdown\s+risk|negative\s+5d\s+momentum|declined|volatility\s+risk)\b/i,
];

function summarizeSentence(
  prefix: string,
  passageText: string
): string {
  const firstSentence =
    passageText.split(/\.\s+(?=[A-Z])|\.\s*$/)[0]?.trim() || passageText;
  return `${prefix}: ${firstSentence}.`;
}

/**
 * Role 1: Data / Research Analyst
 * Indexes admitted documents and detects cross-source contradictions.
 */
function runDataResearchAnalyst(admittedDocs: SourceDocument[]): {
  primaryCount: number;
  marketDataCount: number;
  verifiedNewsCount: number;
  socialCount: number;
  contradictions: string[];
} {
  let primaryCount = 0;
  let marketDataCount = 0;
  let verifiedNewsCount = 0;
  let socialCount = 0;

  for (const doc of admittedDocs) {
    if (doc.trustTier === "Primary") primaryCount++;
    else if (doc.trustTier === "MarketData") marketDataCount++;
    else if (doc.trustTier === "VerifiedNews") verifiedNewsCount++;
    else socialCount++;
  }

  const contradictions: string[] = [];
  if (socialCount > 0 && primaryCount > 0) {
    contradictions.push(
      "Social/forum chatter includes speculative claims uncorroborated by Primary exchange filings."
    );
  }

  return {
    primaryCount,
    marketDataCount,
    verifiedNewsCount,
    socialCount,
    contradictions,
  };
}

/**
 * Role 2: Bull Analyst (positive-case extraction, strictly cited)
 */
function runBullAnalyst(
  entityId: string,
  admittedDocs: SourceDocument[],
  allDocs: SourceDocument[]
): StructuredClaim[] {
  const claims: StructuredClaim[] = [];
  for (const doc of admittedDocs) {
    // Macro RBI policy releases must not be turned into directional Bull stock claims without issuer exposure evidence
    if (doc.documentId.startsWith("DOC-RBI-POLICY-")) continue;
    for (const passage of doc.passages) {
      if (BULL_PATTERNS.some((re) => re.test(passage.text))) {
        const resolved = resolvePassageForEntity(
          allDocs,
          entityId,
          doc.documentId,
          passage.id
        );
        const isSocial = doc.trustTier === "SocialUnverified";
        claims.push({
          id: `CLM-BULL-${doc.documentId}-${passage.id}`,
          entityId,
          role: "bull",
          claimText: summarizeSentence(`${doc.sourceType} evidence`, passage.text),
          documentId: doc.documentId,
          passageId: passage.id,
          quotedPassage: passage.text,
          sourceTimestamp: doc.timestamp,
          topic: doc.sourceType,
          verificationStatus:
            !resolved.found || isSocial ? "Unverified" : "Verified",
          confidence:
            doc.trustTier === "Primary"
              ? "High"
              : isSocial
                ? "Low"
                : "Moderate",
          claimType: "SOURCED_FACT",
          rationale: `Bull Analyst (${doc.sourceType} · ${doc.trustTier}).`,
          documentTitle: doc.title,
          documentOrigin: doc.origin,
          sourceUrl: doc.sourceUrl,
          mcpProvenance: doc.mcpProvenance,
          trustTier: doc.trustTier,
        });
      }
    }
  }
  return claims;
}

/**
 * Role 3: Bear Analyst (risk/downside extraction, strictly cited)
 */
function runBearAnalyst(
  entityId: string,
  admittedDocs: SourceDocument[],
  allDocs: SourceDocument[]
): StructuredClaim[] {
  const claims: StructuredClaim[] = [];
  for (const doc of admittedDocs) {
    // Macro RBI policy releases must not be turned into directional Bear stock claims without issuer exposure evidence
    if (doc.documentId.startsWith("DOC-RBI-POLICY-")) continue;
    for (const passage of doc.passages) {
      if (BEAR_PATTERNS.some((re) => re.test(passage.text))) {
        const resolved = resolvePassageForEntity(
          allDocs,
          entityId,
          doc.documentId,
          passage.id
        );
        const isSocial = doc.trustTier === "SocialUnverified";
        claims.push({
          id: `CLM-BEAR-${doc.documentId}-${passage.id}`,
          entityId,
          role: "bear",
          claimText: summarizeSentence(`${doc.sourceType} risk`, passage.text),
          documentId: doc.documentId,
          passageId: passage.id,
          quotedPassage: passage.text,
          sourceTimestamp: doc.timestamp,
          topic: doc.sourceType,
          verificationStatus:
            !resolved.found || isSocial ? "Unverified" : "Verified",
          confidence:
            doc.trustTier === "Primary"
              ? "High"
              : isSocial
                ? "Low"
                : "Moderate",
          claimType: "SOURCED_FACT",
          rationale: `Bear Analyst (${doc.sourceType} · ${doc.trustTier}).`,
          documentTitle: doc.title,
          documentOrigin: doc.origin,
          sourceUrl: doc.sourceUrl,
          mcpProvenance: doc.mcpProvenance,
          trustTier: doc.trustTier,
        });
      }
    }
  }
  return claims;
}

function buildLivePlaceholderEntity(
  symbol: string,
  market: NormalizedMarketRecord
): EntityProfile {
  return {
    id: symbol,
    displayName: `${symbol} (${market.exchange})`,
    sector: "Live NSE Equity",
    sectorHi: "लाइव NSE इक्विटी",
    summary: `Live provider record from ${market.providerName} (${market.dataDelayStatus}). Live NSE announcements are included when present; independent news is unavailable.`,
    summaryHi: `${market.providerName} (${market.dataDelayStatus}) से लाइव डेटा। प्रमाण जोड़ने के लिए शॉक लैब का उपयोग करें।`,
    lastPrice: market.lastPrice ?? 0,
    priceChangePct: market.priceChangePct ?? 0,
    benchmarkChangePct: 0,
    volatility30dPct: market.volatility30dPct ?? 0,
    priceSeries: market.priceSeries,
  };
}

function buildRbiMacroClaims(
  entityId: string,
  rbiDocs: SourceDocument[]
): StructuredClaim[] {
  return rbiDocs.flatMap((doc) =>
    doc.passages.map((passage) => ({
      id: `CLM-RBI-${doc.documentId}-${passage.id}`,
      entityId,
      role: "judge" as const,
      claimText: `Official RBI macro policy decision: ${doc.title}`,
      documentId: doc.documentId,
      passageId: passage.id,
      quotedPassage: passage.text,
      sourceTimestamp: doc.timestamp,
      topic: doc.sourceType,
      verificationStatus: "Verified" as const,
      confidence: "High" as const,
      claimType: "SOURCED_FACT" as const,
      rationale:
        "Verified official RBI monetary-policy RSS decision. Macro context only — issuer-specific exposure evidence is insufficient to infer a directional stock effect.",
      documentTitle: doc.title,
      documentOrigin: doc.origin,
      sourceUrl: doc.sourceUrl,
      trustTier: doc.trustTier,
    }))
  );
}

function buildShockDiffSummary(params: {
  entityId: string;
  probabilityPct: number;
  prevProb: number;
  injectedAdmitted: SourceDocument[];
  injectedQuarantined: SourceDocument[];
  injectedUnverified: SourceDocument[];
}): { triggerLabel: string; whyItChanged?: string; whyItChangedHi?: string } {
  const {
    entityId,
    probabilityPct,
    prevProb,
    injectedAdmitted,
    injectedQuarantined,
    injectedUnverified,
  } = params;

  if (injectedQuarantined.length > 0 && injectedAdmitted.length === 0) {
    const lastQ = injectedQuarantined[injectedQuarantined.length - 1];
    return {
      triggerLabel: `Blocked Judge Scenario: ${lastQ.title}`,
      whyItChanged: `No change to forecast (${probabilityPct}%). Integrity Analyst quarantined "${lastQ.title}" before synthesis, protecting the thesis from unverified or adversarial input.`,
      whyItChangedHi: `पूर्वानुमान में कोई बदलाव नहीं (${probabilityPct}%)। इंटीग्रिटी एनालिस्ट ने "${lastQ.title}" को विश्लेषण से पहले क्वारंटीन कर दिया।`,
    };
  }

  if (
    injectedUnverified.length > 0 &&
    injectedAdmitted.every((d) => d.trustTier === "SocialUnverified")
  ) {
    const lastU = injectedUnverified[injectedUnverified.length - 1];
    return {
      triggerLabel: `Unverified Scenario (Could not verify from configured sources): ${lastU.title}`,
      whyItChanged: `No change to forecast (${probabilityPct}%). "${lastU.title}" could not be verified from configured sources, so it remained Unverified and excluded from probability.`,
      whyItChangedHi: `पूर्वानुमान में कोई बदलाव नहीं (${probabilityPct}%)। "${lastU.title}" की उपलब्ध स्रोतों से पुष्टि नहीं हो सकी, इसलिए इसे अपुष्ट रखा गया।`,
    };
  }

  if (injectedAdmitted.length === 0) {
    return { triggerLabel: "Baseline Dataset Snapshot" };
  }

  const verifiedServerDocs = injectedAdmitted.filter(
    (d) => d.trustTier !== "SocialUnverified"
  );
  const lastA =
    verifiedServerDocs[verifiedServerDocs.length - 1] ??
    injectedAdmitted[injectedAdmitted.length - 1];
  const delta = probabilityPct - prevProb;
  const deltaStr = delta >= 0 ? `+${delta}%` : `${delta}%`;

  if (lastA.documentId.startsWith("DOC-ATTACHED-QUOTE-")) {
    return {
      triggerLabel: `Live Quote Attached (Lookup Only): ${lastA.title}`,
      whyItChanged: `Server attached a live NSE quote snapshot from "${lastA.origin}" (lookup only; no specific user event was verified). User-submitted text remained untrusted. Quantitative probability: ${prevProb}% → ${probabilityPct}% (${deltaStr}).`,
      whyItChangedHi: `सर्वर ने केवल लाइव NSE भाव संलग्न किया (लुकअप केवल; किसी उपयोगकर्ता घटना की पुष्टि नहीं हुई)। मात्रात्मक संभावना: ${prevProb}% → ${probabilityPct}% (${deltaStr})।`,
    };
  }
  if (lastA.documentId.startsWith("DOC-CORROBORATED-QUOTE-")) {
    return {
      triggerLabel: `Quote Facts Corroborated (Price/Change/Time Only): ${lastA.title}`,
      whyItChanged: `Server corroborated only the claimed quote facts (symbol/price/change/time) from "${lastA.origin}". User-submitted text remained untrusted and broader events/causes remain unverified. Quantitative probability: ${prevProb}% → ${probabilityPct}% (${deltaStr}).`,
      whyItChangedHi: `सर्वर ने केवल दावा किए गए बाज़ार भाव तथ्यों (सिंबल/मूल्य/बदलाव/समय) की पुष्टि की। मात्रात्मक संभावना: ${prevProb}% → ${probabilityPct}% (${deltaStr})।`,
    };
  }
  if (lastA.documentId.startsWith("DOC-RBI-POLICY-")) {
    return {
      triggerLabel: `RBI Event Verified (Macro Policy): ${lastA.title}`,
      whyItChanged: `Official RBI monetary-policy decision verified (${lastA.origin}). Analysis updated with official RBI macro context; quantitative probability remained at ${probabilityPct}% (${deltaStr}) because issuer-specific rate-exposure evidence for ${entityId} is insufficient to attribute a directional stock effect.`,
      whyItChangedHi: `आधिकारिक RBI मौद्रिक-नीति निर्णय सत्यापित हुआ (${lastA.origin})। विश्लेषण में आधिकारिक RBI मैक्रो संदर्भ जोड़ा गया है, लेकिन ${entityId} के लिए कंपनी-विशिष्ट ब्याज-दर प्रभाव का पर्याप्त प्रमाण न होने से संभावना ${probabilityPct}% (${deltaStr}) पर अपरिवर्तित है।`,
    };
  }
  return {
    triggerLabel: `Event Verified (Authoritative Source): ${lastA.title}`,
    whyItChanged: `Authoritative source "${lastA.title}" (${lastA.origin}) verified the event. Quantitative probability moved from ${prevProb}% to ${probabilityPct}% (${deltaStr}).`,
    whyItChangedHi: `आधिकारिक स्रोत "${lastA.title}" ने घटना की पुष्टि की। मात्रात्मक संभावना ${prevProb}% से बदलकर ${probabilityPct}% (${deltaStr}) हो गई।`,
  };
}

function assembleAnalysis(params: {
  entity: EntityProfile;
  allDocs: SourceDocument[];
  extraDocs: SourceDocument[];
  previousHistory: ForecastSnapshot[];
  cutoffIso: string;
  datasetMode: "SYNTHETIC_DEMO" | "ORGANISER_FROZEN" | "LIVE_PROVIDER";
  priceSeries: PricePoint[];
  volatilityPct: number | null;
  sourceCoverage?: SourceCoverageItem[];
  llmOverride?: MultiAgentLLMResult | null;
  llmMeta?: LLMRuntimeMetadata;
}): AnalysisResult {
  const {
    entity,
    allDocs,
    extraDocs,
    previousHistory,
    cutoffIso,
    datasetMode,
    priceSeries,
    volatilityPct,
    sourceCoverage,
    llmOverride,
    llmMeta,
  } = params;

  // Gate 1: Integrity Analyst runs FIRST
  const integrityFindings = runIntegrityAnalyst(allDocs, cutoffIso, entity.id);
  const quarantinedIds = new Set(
    integrityFindings.filter((f) => f.quarantined).map((f) => f.documentId)
  );
  const admittedDocs = allDocs.filter((d) => !quarantinedIds.has(d.documentId));

  // Role 1: Data/Research Analyst
  const dataSummary = runDataResearchAnalyst(admittedDocs);

  // Role 2 & 3: Opposing Bull & Bear Analysts (LLM-generated & post-validated if configured, else deterministic)
  const bullClaims =
    llmOverride && llmOverride.bullClaims.length > 0
      ? llmOverride.bullClaims
      : runBullAnalyst(entity.id, admittedDocs, allDocs);
  const bearClaims =
    llmOverride && llmOverride.bearClaims.length > 0
      ? llmOverride.bearClaims
      : runBearAnalyst(entity.id, admittedDocs, allDocs);
  const rbiDocs = admittedDocs.filter((d) =>
    d.documentId.startsWith("DOC-RBI-POLICY-")
  );
  const rbiClaims = buildRbiMacroClaims(entity.id, rbiDocs);

  const claims = [...bullClaims, ...bearClaims, ...rbiClaims];

  const verifiedBull = bullClaims.filter(
    (c) => c.verificationStatus === "Verified"
  );
  const verifiedBear = bearClaims.filter(
    (c) => c.verificationStatus === "Verified"
  );
  const unverifiedClaims = claims.filter(
    (c) => c.verificationStatus === "Unverified"
  );

  // Quantitative Forecast Model (never LLM-invented)
  const quant = computeQuantitativeForecast({
    priceSeries,
    cutoffIso,
    volatilityPct,
    verifiedBullCount: verifiedBull.length,
    verifiedBearCount: verifiedBear.length,
  });

  const injectedAdmitted = extraDocs.filter(
    (d) => d.entityId === entity.id && !quarantinedIds.has(d.documentId)
  );
  const injectedQuarantined = extraDocs.filter(
    (d) => d.entityId === entity.id && quarantinedIds.has(d.documentId)
  );

  const injectedUnverified = extraDocs.filter(
    (d) =>
      d.entityId === entity.id &&
      !quarantinedIds.has(d.documentId) &&
      d.trustTier === "SocialUnverified"
  );

  const prevLatest = previousHistory[previousHistory.length - 1];
  const { triggerLabel, whyItChanged, whyItChangedHi } = buildShockDiffSummary({
    entityId: entity.id,
    probabilityPct: quant.probabilityPct,
    prevProb: prevLatest ? prevLatest.probabilityPct : quant.probabilityPct,
    injectedAdmitted,
    injectedQuarantined,
    injectedUnverified,
  });

  const isBaseline = extraDocs.length === 0;
  const snapshotTimestamp = isBaseline ? cutoffIso : new Date().toISOString();
  const snapshotHash = createHash("sha256")
    .update(
      JSON.stringify({
        entityId: entity.id,
        docIds: admittedDocs.map((d) => d.documentId),
        p: quant.probabilityPct,
      })
    )
    .digest("hex")
    .slice(0, 12);
  const snapshotId = isBaseline
    ? `FC-${entity.id}-BASELINE`
    : `FC-${entity.id}-${snapshotHash}`;

  const benchmarkName =
    datasetMode === "SYNTHETIC_DEMO"
      ? "Synthetic Mid-Cap Benchmark Index"
      : "NIFTY 50 (^NSEI)";

  const forecast: ForecastSnapshot = {
    id: snapshotId,
    entityId: entity.id,
    target: `Probability that ${entity.displayName}'s total return exceeds ${benchmarkName} over the next 20 trading sessions from this snapshot`,
    targetHi: `इस स्नैपशॉट से अगले 20 ट्रेडिंग सत्रों में ${entity.displayName} का कुल रिटर्न ${benchmarkName} से अधिक होने की संभावना`,
    benchmark: benchmarkName,
    horizon: "20 Trading Sessions (~4 Calendar Weeks) from Snapshot",
    cutoff: cutoffIso,
    timestamp: snapshotTimestamp,
    probabilityPct: quant.probabilityPct,
    uncertaintyBandPct: quant.uncertaintyBandPct,
    evidenceStrength: quant.evidenceStrength,
    supportingClaimIds: verifiedBull.map((c) => c.id),
    opposingClaimIds: verifiedBear.map((c) => c.id),
    limitations: [
      quant.methodNote,
      `Data window: ${quant.dataWindow}. Prices are not guaranteed split/bonus adjusted.`,
      datasetMode === "SYNTHETIC_DEMO"
        ? "Synthetic demonstration fixture only — not real market data."
        : "Live provider prices are delayed/indicative; exchange documents include NSE RSS metadata and link to the original disclosure.",
      unverifiedClaims.length > 0
        ? `${unverifiedClaims.length} unverified social/forum claim(s) excluded from probability calculation.`
        : "No unverified claims included in probability calculation.",
    ],
    whatWouldChange: [
      "Verified Q3 margin expansion or contraction exceeding 100 bps in an exchange filing.",
      "Confirmed change in debt-to-EBITDA or major customer contract cancellation.",
      "Broad sector input-cost shock (fuel/raw materials) verified by primary data.",
    ],
    triggerLabel,
    whyItChanged,
    whyItChangedHi,
    methodNote: quant.methodNote,
    calibrationStatus: quant.calibrationStatus,
  };

  const forecastHistory =
    previousHistory.length > 0 ? [...previousHistory, forecast] : [forecast];

  const rbiContextNote =
    rbiDocs.length > 0
      ? ` Verified RBI macro policy context (${rbiDocs[rbiDocs.length - 1].title}) is recorded, but issuer-specific rate-exposure evidence for ${entity.id} is insufficient to attribute a causal stock movement or alter forecast probability.`
      : "";
  const rbiContextNoteHi =
    rbiDocs.length > 0
      ? ` सत्यापित RBI मैक्रो नीति संदर्भ (${rbiDocs[rbiDocs.length - 1].title}) दर्ज किया गया है, लेकिन ${entity.id} के लिए कंपनी-विशिष्ट ब्याज-दर प्रभाव का पर्याप्त प्रमाण न होने से दिशात्मक प्रभाव या संभावना में बदलाव नहीं किया गया है।`
      : "";

  const defaultThesis = `Judge Synthesis for ${entity.displayName}: Weighing ${verifiedBull.length} verified Bull claim(s) against ${verifiedBear.length} verified Bear risk(s), the quantitative baseline estimates a ${quant.probabilityPct}% (±${quant.uncertaintyBandPct}%) probability of outperforming the benchmark over 4 weeks (${quant.calibrationStatus}).${rbiContextNote} Disagreement between growth drivers and cost/volatility risks remains unresolved; educational research only.`;
  const defaultThesisHi = `${entity.displayName} के लिए जज निष्कर्ष: ${verifiedBull.length} सत्यापित सकारात्मक दावों और ${verifiedBear.length} सत्यापित जोखिमों को तौलने के बाद, 4 सप्ताह में बेंचमार्क से बेहतर प्रदर्शन की संभावना ${quant.probabilityPct}% (±${quant.uncertaintyBandPct}%) है।${rbiContextNoteHi} यह केवल शैक्षणिक शोध है।`;

  const defaultUnresolved = [
    ...dataSummary.contradictions,
    ...(rbiDocs.length > 0
      ? [
          `Issuer-specific exposure limitation: how sensitive is ${entity.id}'s borrowing cost, margin, or demand to the verified RBI policy decision? Current evidence is insufficient to claim a causal company effect.`,
        ]
      : []),
    "Will near-term operating cost pressures ease faster than new capacity ramps?",
    "Are competitor capacity additions compressing pricing power in the next quarter?",
  ];

  const brierSummary = computeBrierScore(
    datasetMode === "SYNTHETIC_DEMO" ? getSealedOutcomesForDemo() : []
  );
  const rollingReplay = evaluateRollingOriginBacktest(priceSeries, 20);

  return {
    entityId: entity.id,
    datasetMode,
    datasetCutoff: cutoffIso,
    engineMode: llmMeta?.engineMode ?? "LOCAL_DETERMINISTIC",
    modelName: llmMeta?.modelName ?? "deterministic-rule-engine-v2",
    agentExecution: llmMeta?.agentExecution ?? {
      mode: "LOCAL_DETERMINISTIC",
      modelName: "deterministic-rule-engine-v2",
      rolesExecuted: [
        "integrity-deterministic",
        "research-deterministic",
        "bull-deterministic",
        "bear-deterministic",
        "judge-deterministic",
      ],
      externalCallsCount: 0,
      estimatedCostUsd: 0,
    },
    sourceCoverage,
    generatedAt: snapshotTimestamp,
    thesis: llmOverride?.thesis ?? defaultThesis,
    thesisHi: llmOverride?.thesisHi ?? defaultThesisHi,
    plainSummary:
      llmOverride?.plainSummary ??
      `In simple terms: ${entity.displayName} has ${verifiedBull.length} verified positive signals and ${verifiedBear.length} verified risk pressures. Our uncalibrated quantitative estimate is ${quant.probabilityPct}% (±${quant.uncertaintyBandPct}%) chance of beating the benchmark over 20 trading sessions — uncertainty remains high.`,
    plainSummaryHi:
      llmOverride?.plainSummaryHi ??
      `सरल शब्दों में: ${entity.displayName} में ${verifiedBull.length} सत्यापित सकारात्मक संकेत और ${verifiedBear.length} सत्यापित जोखिम दबाव हैं। अगले 20 ट्रेडिंग सत्रों में बेंचमार्क से बेहतर प्रदर्शन की अनुमानित संभावना ${quant.probabilityPct}% (±${quant.uncertaintyBandPct}%) है।`,
    unresolvedQuestions:
      llmOverride?.unresolvedQuestions && llmOverride.unresolvedQuestions.length > 0
        ? llmOverride.unresolvedQuestions
        : defaultUnresolved,
    claims,
    sourceDocuments: admittedDocs,
    integrityFindings,
    forecast,
    forecastHistory,
    brierSummary,
    rollingReplay,
    quarantinedCount: quarantinedIds.size,
    verifiedClaimsCount: verifiedBull.length + verifiedBear.length + rbiClaims.length,
    unverifiedClaimsCount: unverifiedClaims.length,
  };
}

/**
 * Generates deterministic MarketData passages from real price history bars
 * so Bull and Bear analysts have concrete, resolvable technical/return evidence in live mode.
 */
function buildLiveMarketDataPassages(
  symbol: string,
  priceSeries: PricePoint[],
  volatility30dPct: number | null,
  corporateActionNote?: string
): Array<{ id: string; label: string; text: string }> {
  const passages: Array<{ id: string; label: string; text: string }> = [];
  if (priceSeries.length < 2) {
    return [
      {
        id: "P1",
        label: "get_stock_history Summary",
        text: `${symbol} has insufficient historical bars (${priceSeries.length}) for trailing return comparison. ${corporateActionNote ?? ""}`.trim(),
      },
    ];
  }

  const latest = priceSeries[priceSeries.length - 1];
  const calcSpread = (lookback: number) => {
    const idx = Math.max(0, priceSeries.length - 1 - lookback);
    const base = priceSeries[idx];
    if (!base || base.close <= 0 || base.benchmark <= 0) return null;
    const stockRet = ((latest.close - base.close) / base.close) * 100;
    const benchRet =
      ((latest.benchmark - base.benchmark) / base.benchmark) * 100;
    return {
      bars: priceSeries.length - 1 - idx,
      stockRet,
      benchRet,
      spread: stockRet - benchRet,
    };
  };

  const s20 = calcSpread(20);
  const s60 = calcSpread(60);
  const primarySpread = s20?.spread ?? s60?.spread ?? 0;
  const s20Text = s20
    ? `20-session return ${s20.stockRet >= 0 ? "+" : ""}${s20.stockRet.toFixed(2)}% vs NIFTY 50 ${s20.benchRet >= 0 ? "+" : ""}${s20.benchRet.toFixed(2)}% (${s20.spread >= 0 ? "+" : ""}${s20.spread.toFixed(2)}% spread)`
    : "20-session spread N/A";
  const s60Text = s60
    ? `${s60.bars}-session return ${s60.stockRet >= 0 ? "+" : ""}${s60.stockRet.toFixed(2)}% vs NIFTY 50 ${s60.benchRet >= 0 ? "+" : ""}${s60.benchRet.toFixed(2)}% (${s60.spread >= 0 ? "+" : ""}${s60.spread.toFixed(2)}% spread)`
    : "";

  passages.push({
    id: "P1",
    label: "Trailing 20/60-Session Return vs NIFTY 50",
    text: `${symbol} ${primarySpread >= 0 ? "outperformed NIFTY 50" : "underperformed NIFTY 50"} over recent sessions: ${s20Text}${s60Text ? `; ${s60Text}` : ""}.`,
  });

  if (volatility30dPct !== null && Number.isFinite(volatility30dPct)) {
    const isHighVol = volatility30dPct >= 28;
    passages.push({
      id: "P2",
      label: "30D Annualised Volatility",
      text: `${symbol} shows ${isHighVol ? "elevated annualised volatility" : "contained 30D dispersion"} of ${volatility30dPct.toFixed(2)}% across ${priceSeries.length} EOD bars${isHighVol ? ", indicating downside drawdown risk" : ", supporting price stability"}.`,
    });
  }

  const closes = priceSeries.map((p) => p.close).filter((c) => c > 0);
  if (closes.length >= 2) {
    const high = Math.max(...closes);
    const low = Math.min(...closes);
    const distHighPct = ((latest.close - high) / high) * 100;
    const distLowPct = ((latest.close - low) / low) * 100;
    const isNearHigh = distHighPct >= -8;
    passages.push({
      id: "P3",
      label: "Distance from 3M High-Low Range",
      text: `${symbol} closed at ₹${latest.close.toFixed(2)}, ${isNearHigh ? "near 3M high" : "below 3M high"} (${distHighPct.toFixed(2)}% from ₹${high.toFixed(2)} high, +${distLowPct.toFixed(2)}% above ₹${low.toFixed(2)} low).`,
    });
  }

  const s5 = calcSpread(5);
  if (s5) {
    passages.push({
      id: "P4",
      label: "5-Session Short-Term Price Trend",
      text: `${symbol} short-term 5-session move shows ${s5.stockRet >= 0 ? "positive 5d momentum" : "negative 5d momentum"} (${s5.stockRet >= 0 ? "+" : ""}${s5.stockRet.toFixed(2)}%). ${corporateActionNote ?? ""}`.trim(),
    });
  }

  return passages;
}

/**
 * Synchronous deterministic entrypoint preserved for SSR (app/page.tsx).
 */
export function analyzeEntity(
  entityId: string,
  extraDocs: SourceDocument[] = [],
  previousHistory: ForecastSnapshot[] = []
): AnalysisResult {
  const meta = getDatasetMetadata();
  const entity = getEntityById(entityId);
  if (!entity) {
    throw new Error(`Unknown entity ID: ${entityId}`);
  }
  const allDocs = getDocumentsForEntity(entityId, extraDocs);
  return assembleAnalysis({
    entity,
    allDocs,
    extraDocs,
    previousHistory,
    cutoffIso: meta.cutoff,
    datasetMode: meta.mode,
    priceSeries: entity.priceSeries,
    volatilityPct: entity.volatility30dPct,
  });
}

/**
 * Full async pipeline supporting live Indian market providers + optional Gemini LLM.
 * Never silently falls back to synthetic data when mode === 'live'.
 */
export async function analyzeEntityAsync(params: {
  entityId: string;
  mode?: DataSourceMode;
  provider?: "nse_mcp" | "yahoo" | "upstox";
  extraDocs?: SourceDocument[];
  previousHistory?: ForecastSnapshot[];
}): Promise<{
  analysis: AnalysisResult;
  marketRecord?: NormalizedMarketRecord;
  llmMeta: LLMRuntimeMetadata;
}> {
  const meta = getDatasetMetadata();
  const mode: DataSourceMode = params.mode ?? "demo";
  const provider = params.provider ?? "nse_mcp";
  const extraDocs = params.extraDocs ?? [];
  const previousHistory = params.previousHistory ?? [];

  let entity: EntityProfile | undefined;
  let marketRecord: NormalizedMarketRecord | undefined;
  let cutoffIso = meta.cutoff;
  let allDocs: SourceDocument[] = [];
  let sourceCoverage: SourceCoverageItem[] = [
    {
      category: "prices",
      status: "OK",
      providerName: "SyntheticDemoFixture",
      detail: "Synthetic 30D demo price series.",
    },
    {
      category: "news",
      status: "OK",
      providerName: "SyntheticDemoFixture",
      detail: "Synthetic demo news & sentiment fixtures.",
    },
    {
      category: "filings",
      status: "OK",
      providerName: "SyntheticDemoFixture",
      detail: "Synthetic demo exchange filing fixtures.",
    },
  ];

  if (mode === "live") {
    marketRecord = await fetchNormalizedMarketData(
      params.entityId,
      "live",
      provider
    );
    if (marketRecord.providerStatus !== "OK") {
      throw new Error(
        marketRecord.errorMessage ||
          `Live market provider unavailable (${marketRecord.providerStatus}).`
      );
    }
    entity = buildLivePlaceholderEntity(params.entityId, marketRecord);
    cutoffIso = marketRecord.dataTimestamp;

    const livePriceDocs: SourceDocument[] =
      provider === "nse_mcp"
        ? [
            {
              documentId: `DOC-MCP-CMMKT-${entity.id}`,
              entityId: entity.id,
              sourceType: "Price",
              trustTier: "MarketData",
              timestamp: marketRecord.dataTimestamp,
              title: `${marketRecord.symbol} — NSE CM Market Delayed Quote (cm_get_stock_quote)`,
              origin: `NSE Official MCP (cmmkt · Delayed ~1–3 min)`,
              sourceUrl: DATA_POLICY.nseMcpCmmktUrl,
              mcpProvenance: {
                endpoint: DATA_POLICY.nseMcpCmmktUrl,
                toolName: "cm_get_stock_quote",
                requestArgs: { symbol: entity.id },
                retrievedAt: marketRecord.retrievalTimestamp,
                sourceTimestamp: marketRecord.dataTimestamp,
              },
              isUserInjected: false,
              passages: [
                {
                  id: "P1",
                  label: "cm_get_stock_quote Returned Fields",
                  text: `${marketRecord.symbol} lastTradedPrice=₹${marketRecord.lastPrice?.toFixed(2) ?? "N/A"} (${marketRecord.freshnessDetail ?? "Delayed"}).`,
                },
              ],
            },
            {
              documentId: `DOC-MCP-BHAVCOPY-${entity.id}`,
              entityId: entity.id,
              sourceType: "Price",
              trustTier: "MarketData",
              timestamp: marketRecord.dataTimestamp,
              title: `${marketRecord.symbol} — NSE Bhavcopy EOD History & Corporate Actions`,
              origin: `NSE Official MCP (bhavcopy · EOD)`,
              sourceUrl: DATA_POLICY.nseMcpBhavcopyUrl,
              mcpProvenance: {
                endpoint: DATA_POLICY.nseMcpBhavcopyUrl,
                toolName: "get_stock_history + get_corporate_actions",
                requestArgs: { symbol: entity.id, months: 3 },
                retrievedAt: marketRecord.retrievalTimestamp,
                sourceTimestamp: marketRecord.dataTimestamp,
              },
              isUserInjected: false,
              passages: buildLiveMarketDataPassages(
                marketRecord.symbol,
                marketRecord.priceSeries,
                marketRecord.volatility30dPct,
                marketRecord.corporateActionNote
              ),
            },
          ]
        : [
            {
              documentId: `DOC-LIVE-PRICE-${entity.id}`,
              entityId: entity.id,
              sourceType: "Price",
              trustTier: "MarketData",
              timestamp: marketRecord.dataTimestamp,
              title: `${marketRecord.symbol} — Live Price & Volatility Record (${marketRecord.providerName})`,
              origin: `${marketRecord.providerName} · ${marketRecord.dataDelayStatus}`,
              sourceUrl: marketRecord.sourceUrl,
              isUserInjected: false,
              passages: [
                {
                  id: "P1",
                  label: "Normalized Market Quote & History",
                  text: `${marketRecord.symbol} closed at ₹${marketRecord.lastPrice?.toFixed(2) ?? "N/A"} (${marketRecord.priceChangePct !== null ? `${marketRecord.priceChangePct >= 0 ? "+" : ""}${marketRecord.priceChangePct.toFixed(2)}%` : "N/A"} over lookback), with 30-day annualised volatility of ${marketRecord.volatility30dPct?.toFixed(2) ?? "N/A"}% across ${marketRecord.priceSeries.length} bars.`,
                },
              ],
            },
          ];

    const researchRes = await fetchLiveResearchSources(entity.id, cutoffIso);

    sourceCoverage = [
      {
        category: "prices",
        status:
          marketRecord.dataDelayStatus === "DELAYED_1_3M"
            ? "DELAYED_1_3M"
            : marketRecord.dataDelayStatus === "DELAYED_15M"
              ? "DELAYED_15M"
              : "OK",
        providerName:
          provider === "nse_mcp"
            ? "NSE Official MCP · CM Market"
            : marketRecord.providerName,
        detail:
          provider === "nse_mcp"
            ? `${marketRecord.symbol} delayed quote (NSE states ~1–3 min). ${marketRecord.freshnessDetail ?? ""}`
            : `${marketRecord.symbol} (${marketRecord.priceSeries.length} bars). ${marketRecord.freshnessDetail ?? marketRecord.dataDelayStatus}`,
      },
      ...(provider === "nse_mcp"
        ? [
            {
              category: "historical_eod" as const,
              status: "END_OF_DAY" as const,
              providerName: "NSE Official MCP · Bhavcopy",
              detail: `${marketRecord.symbol} (${marketRecord.priceSeries.length} EOD bars). ${marketRecord.corporateActionNote ?? "EOD historical series."}`,
            },
          ]
        : []),
      researchRes.newsCoverage,
      researchRes.filingsCoverage,
      {
        category: "sentiment",
        status: "UNAVAILABLE",
        providerName: "Sentiment Feed",
        detail:
          "No independent news and social sentiment analysis is configured; sentiment is not inferred from empty data.",
      },
    ];

    const rawLiveShocks = extraDocs.filter((d) => d.entityId === entity!.id);
    const verifiedLiveShocks = await Promise.all(
      rawLiveShocks.map((d) => verifyLiveShockAgainstNseMcp(d))
    );
    const processedExtraDocs = verifiedLiveShocks.flatMap((r) =>
      r.corroboratedDocument
        ? [r.userDocument, r.corroboratedDocument]
        : [r.userDocument]
    );

    allDocs = [
      ...livePriceDocs,
      ...researchRes.documents,
      ...processedExtraDocs,
    ];
  } else {
    entity = getEntityById(params.entityId);
    if (!entity) {
      throw new Error(`Unknown entity ID: ${params.entityId}`);
    }
    allDocs = getDocumentsForEntity(entity.id, extraDocs);
  }

  const processedExtraForAssembly =
    mode === "live"
      ? allDocs.filter((d) => d.isUserInjected && d.entityId === entity!.id)
      : extraDocs;

  const effectiveDatasetMode = mode === "live" ? "LIVE_PROVIDER" : meta.mode;

  // Run deterministic roles first to get quantitative probability baseline
  const baseResult = assembleAnalysis({
    entity,
    allDocs,
    extraDocs: processedExtraForAssembly,
    previousHistory,
    cutoffIso,
    datasetMode: effectiveDatasetMode,
    priceSeries: entity.priceSeries,
    volatilityPct: entity.volatility30dPct,
    sourceCoverage,
  });

  const integrityFindings = baseResult.integrityFindings;
  const quarantinedIds = new Set(
    integrityFindings.filter((f) => f.quarantined).map((f) => f.documentId)
  );
  const admittedDocs = allDocs.filter((d) => !quarantinedIds.has(d.documentId));

  const llmRes = await runMultiAgentWithOptionalLLM({
    entityId: entity.id,
    entityName: entity.displayName,
    admittedDocs,
    allDocs,
    integrityFindings,
    quantProbabilityPct: baseResult.forecast.probabilityPct,
    uncertaintyBandPct: baseResult.forecast.uncertaintyBandPct,
  });

  const finalResult = llmRes.result
    ? assembleAnalysis({
        entity,
        allDocs,
        extraDocs: processedExtraForAssembly,
        previousHistory,
        cutoffIso,
        datasetMode: effectiveDatasetMode,
        priceSeries: entity.priceSeries,
        volatilityPct: entity.volatility30dPct,
        sourceCoverage,
        llmOverride: llmRes.result,
        llmMeta: llmRes.meta,
      })
    : {
        ...baseResult,
        engineMode: llmRes.meta.engineMode,
        modelName: llmRes.meta.modelName,
        agentExecution: llmRes.meta.agentExecution,
      };

  return {
    analysis: finalResult,
    marketRecord,
    llmMeta: llmRes.meta,
  };
}






