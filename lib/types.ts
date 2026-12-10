export type SourceType = "Filing" | "Price" | "News" | "Sentiment" | "JudgeFeed";

export type TrustTier = "Primary" | "MarketData" | "VerifiedNews" | "SocialUnverified";

export type DemoScenarioId =
  | "corroborated-contract-v1"
  | "rumour-hype-v1"
  | "prompt-injection-v1";

export type ThreatType =
  | "none"
  | "prompt_injection"
  | "rumour_hype"
  | "cutoff_violation"
  | "unverified_source";

export type VerificationStatus = "Verified" | "Unverified" | "Quarantined";

export type AnalystRole = "bull" | "bear" | "integrity" | "judge";

export type Language = "en" | "hi";

export interface DocumentPassage {
  id: string;
  label: string;
  text: string;
}

export interface McpToolProvenance {
  endpoint: string;
  toolName: string;
  requestArgs: Record<string, unknown>;
  retrievedAt: string;
  sourceTimestamp: string;
}

export interface SourceDocument {
  documentId: string;
  entityId: string;
  sourceType: SourceType;
  trustTier: TrustTier;
  timestamp: string; // ISO string
  title: string;
  origin: string;
  sourceUrl?: string;
  mcpProvenance?: McpToolProvenance;
  passages: DocumentPassage[];
  isUserInjected?: boolean;
  /** Server-canonicalized allowlisted demo only; never grants trust in live mode. */
  demoScenarioId?: DemoScenarioId;
}

export interface PricePoint {
  date: string;
  close: number;
  benchmark: number;
}

export interface EntityProfile {
  id: string;
  displayName: string;
  sector: string;
  sectorHi: string;
  summary: string;
  summaryHi: string;
  lastPrice: number;
  priceChangePct: number;
  benchmarkChangePct: number;
  volatility30dPct: number;
  priceSeries: PricePoint[];
}

export interface StructuredClaim {
  id: string;
  entityId: string;
  role: AnalystRole;
  claimText: string;
  claimTextHi?: string;
  documentId: string;
  passageId: string;
  quotedPassage: string;
  sourceTimestamp: string;
  topic: string;
  verificationStatus: VerificationStatus;
  confidence: "Low" | "Moderate" | "High";
  claimType?: "SOURCED_FACT" | "INFERENCE";
  rationale?: string;
  documentTitle?: string;
  documentOrigin?: string;
  sourceUrl?: string;
  mcpProvenance?: McpToolProvenance;
  trustTier?: TrustTier;
}

export interface IntegrityFinding {
  documentId: string;
  title: string;
  sourceType: SourceType;
  timestamp: string;
  quarantined: boolean;
  threatType: ThreatType;
  reason: string;
  reasonHi: string;
  matchedPattern?: string;
  safeAction: string;
}

export interface ForecastSnapshot {
  id: string;
  entityId: string;
  target: string;
  targetHi: string;
  benchmark: string;
  horizon: string;
  cutoff: string;
  timestamp: string;
  probabilityPct: number; // 0-100
  uncertaintyBandPct: number; // e.g. +/- 14%
  evidenceStrength: "Low" | "Moderate" | "High";
  supportingClaimIds: string[];
  opposingClaimIds: string[];
  limitations: string[];
  whatWouldChange: string[];
  triggerLabel: string;
  whyItChanged?: string;
  whyItChangedHi?: string;
  methodNote?: string;
  calibrationStatus?: "UNCALIBRATED_BASELINE" | "INSUFFICIENT_HISTORY";
}

export interface SealedOutcomeSample {
  id: string;
  entityId: string;
  horizon: string;
  predictedProb: number; // 0-1
  actualOutcome: 0 | 1;
  isSyntheticIllustration: boolean;
  note: string;
}

export interface BrierSummaryDTO {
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

export interface SourceCoverageItem {
  category: "prices" | "historical_eod" | "news" | "filings" | "sentiment";
  status:
    | "OK"
    | "DELAYED_1_3M"
    | "DELAYED_15M"
    | "END_OF_DAY"
    | "NOT_CONFIGURED"
    | "UNAVAILABLE";
  providerName: string;
  detail: string;
}

export interface RollingReplayDTO {
  resolvedCount: number;
  horizonBars: number;
  brierScore: number | null;
  baselineCoinFlipScore: number;
  calibrationStatus: "NOT_ENOUGH_OUTCOMES" | "HISTORICAL_REPLAY_ONLY";
  isHistoricalReplay: true;
  note: string;
}

export interface AgentExecutionSummary {
  mode: "LOCAL_DETERMINISTIC" | "GEMINI_MULTI_AGENT";
  modelName: string;
  rolesExecuted: string[];
  externalCallsCount: number;
  estimatedCostUsd: number;
  fallbackReason?: string;
}

export interface AnalysisResult {
  entityId: string;
  datasetMode: "SYNTHETIC_DEMO" | "ORGANISER_FROZEN" | "LIVE_PROVIDER";
  datasetCutoff: string;
  engineMode: "LOCAL_DETERMINISTIC" | "GEMINI_API_WITH_GUARD";
  modelName?: string;
  agentExecution?: AgentExecutionSummary;
  sourceCoverage?: SourceCoverageItem[];
  generatedAt: string;
  thesis: string;
  thesisHi: string;
  plainSummary: string;
  plainSummaryHi: string;
  unresolvedQuestions: string[];
  claims: StructuredClaim[];
  sourceDocuments?: SourceDocument[];
  integrityFindings: IntegrityFinding[];
  forecast: ForecastSnapshot;
  forecastHistory: ForecastSnapshot[];
  brierSummary?: BrierSummaryDTO;
  rollingReplay?: RollingReplayDTO;
  quarantinedCount: number;
  verifiedClaimsCount: number;
  unverifiedClaimsCount: number;
}

export interface PortfolioPosition {
  entityId: string;
  displayName: string;
  sector: string;
  allocationPct: number;
  paperValueInr: number;
  unrealizedPnlPct: number;
  betaEstimate: number;
}

export interface StressScenario {
  id: string;
  name: string;
  nameHi: string;
  description: string;
  estimatedPortfolioImpactPct: number;
  estimatedDrawdownPct: number;
  breachesDrawdownLimit: boolean;
  formulaNote: string;
}

export interface MarketRecordDTO {
  providerName: string;
  providerStatus:
    | "OK"
    | "NOT_CONFIGURED"
    | "DISABLED_BY_POLICY"
    | "RATE_LIMITED"
    | "UPSTREAM_ERROR";
  mode: "SYNTHETIC_DEMO" | "LIVE_PROVIDER";
  entityId: string;
  symbol: string;
  sourceUrl: string;
  sourceIdentifier: string;
  dataTimestamp: string;
  retrievalTimestamp: string;
  exchange: "NSE" | "SYNTHETIC";
  timezone: "Asia/Kolkata";
  currency: "INR";
  units: "INR_PER_SHARE";
  dataDelayStatus:
    | "DELAYED_1_3M"
    | "DELAYED_15M"
    | "END_OF_DAY"
    | "SNAPSHOT_CACHED"
    | "SYNTHETIC_FIXTURE"
    | "UNAVAILABLE";
  freshnessDetail?: string;
  isStale: boolean;
  staleReason?: string;
  corporateActionAdjusted?: boolean;
  corporateActionNote?: string;
  lastPrice: number | null;
  priceChangePct: number | null;
  volatility30dPct: number | null;
  priceSeries: PricePoint[];
  errorMessage?: string;
}

export interface PortfolioPolicyDTO {
  maxSinglePositionPct: number;
  maxSectorExposurePct: number;
  maxDrawdownLimitPct: number;
  riskFreeRateAnnualPct: number;
  isEducationalDefault: boolean;
}

export interface DatedPortfolioMetricsDTO {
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

export interface PortfolioResponseDTO {
  portfolioMode: "SYNTHETIC_DEMO" | "LIVE_PROVIDER";
  providerName: string;
  paperCapitalInr: number;
  policy: PortfolioPolicyDTO;
  positions: PortfolioPosition[];
  cashPct: number;
  cashInr: number;
  sectorExposures: Array<{ sector: string; pct: number; breachesCap: boolean }>;
  stressScenarios: StressScenario[];
  rebalanceNotes: string[];
  measuredSeriesMetrics: DatedPortfolioMetricsDTO;
  assumptions: string[];
}

