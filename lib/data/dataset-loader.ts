import {
  DATASET_CUTOFF,
  DATASET_MODE,
  SYNTHETIC_DOCUMENTS,
  SYNTHETIC_ENTITIES,
  SYNTHETIC_SEALED_OUTCOMES,
} from "@/lib/data/synthetic-fixture";
import { NormalizedMarketRecord } from "@/lib/data/market-provider";
import { DATA_POLICY, DataSourceMode } from "@/lib/data/provider-policy";
import { SyntheticDemoProvider } from "@/lib/data/providers/synthetic-demo";
import { NseMcpProvider } from "@/lib/data/providers/nse-mcp";
import { EntityProfile, SealedOutcomeSample, SourceDocument } from "@/lib/types";

const syntheticProvider = new SyntheticDemoProvider();
const nseMcpProvider = new NseMcpProvider();

function buildDisabledProviderRecord(
  symbolOrEntityId: string,
  provider: "yahoo" | "upstox"
): NormalizedMarketRecord {
  const cleanSymbol = symbolOrEntityId.trim().toUpperCase();
  const now = new Date().toISOString();
  const isUpstox = provider === "upstox";
  const errorMessage = isUpstox
    ? "Upstox Developer API v2 is disabled by policy: Upstox prohibits educational and paper-trading platforms from displaying its API market data to users."
    : "Yahoo Finance is disabled by policy: undocumented chart endpoints are not enabled in SignalDesk.";
  return {
    providerName: isUpstox ? "UpstoxDeveloperAPIv2" : "YahooFinanceIndia",
    providerStatus: "DISABLED_BY_POLICY",
    mode: "LIVE_PROVIDER",
    entityId: cleanSymbol,
    symbol: cleanSymbol,
    sourceUrl: isUpstox
      ? "https://upstox.com/developer/api-documentation/"
      : "https://finance.yahoo.com",
    sourceIdentifier: `${provider}:${cleanSymbol}`,
    dataTimestamp: now,
    retrievalTimestamp: now,
    exchange: "NSE",
    timezone: "Asia/Kolkata",
    currency: "INR",
    units: "INR_PER_SHARE",
    dataDelayStatus: "UNAVAILABLE",
    freshnessDetail: "Disabled by provider policy.",
    isStale: true,
    staleReason: errorMessage,
    lastPrice: null,
    priceChangePct: null,
    volatility30dPct: null,
    priceSeries: [],
    errorMessage,
  };
}

/** Returns dataset mode, cutoff, and policy metadata for diagnostics. */
export function getDatasetMetadata() {
  return {
    mode: DATASET_MODE,
    cutoff: DATASET_CUTOFF,
    isSynthetic: true,
    policyDefaultMode: DATA_POLICY.defaultMode,
    allowExternalMarketData: DATA_POLICY.allowExternalMarketData,
    notice:
      "Synthetic Demonstration Fixture active — no organiser dataset has been placed in /data/organiser yet.",
  };
}

/** Returns all synthetic demo entity profiles. */
export function getEntities(): EntityProfile[] {
  return SYNTHETIC_ENTITIES;
}

/** Returns the entity profile for a given id, or undefined if not found. */
export function getEntityById(entityId: string): EntityProfile | undefined {
  return SYNTHETIC_ENTITIES.find((e) => e.id === entityId);
}

/**
 * Strict timestamp cutoff check.
 * Rejects malformed timestamps as out-of-bounds (returns true) so invalid
 * dates can NEVER bypass the cutoff boundary.
 */
export function isAfterCutoff(
  timestampIso: string,
  cutoffIso = DATASET_CUTOFF
): boolean {
  const docTime = Date.parse(timestampIso);
  const cutoffTime = Date.parse(cutoffIso);
  if (Number.isNaN(docTime) || Number.isNaN(cutoffTime)) return true;
  return docTime > cutoffTime;
}

/** Returns true if the given timestamp is a syntactically valid ISO date string. */
export function isValidIsoTimestamp(timestampIso: string): boolean {
  if (typeof timestampIso !== "string" || timestampIso.trim().length < 10) {
    return false;
  }
  const parsed = Date.parse(timestampIso);
  return !Number.isNaN(parsed);
}

/** Returns all base + injected documents for an entity, sorted newest-first. */
export function getDocumentsForEntity(
  entityId: string,
  extraDocs: SourceDocument[] = []
): SourceDocument[] {
  const baseDocs = SYNTHETIC_DOCUMENTS.filter((d) => d.entityId === entityId);
  const injected = extraDocs.filter((d) => d.entityId === entityId);
  return [...baseDocs, ...injected].sort(
    (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
  );
}

/** Looks up a passage by documentId + passageId within a doc list. Returns found/text/timestamp. */
export function resolvePassage(
  docs: SourceDocument[],
  documentId: string,
  passageId: string
): { found: boolean; text?: string; timestamp?: string } {
  const doc = docs.find((d) => d.documentId === documentId);
  if (!doc) return { found: false };
  const passage = doc.passages.find((p) => p.id === passageId);
  if (!passage) return { found: false };
  return { found: true, text: passage.text, timestamp: doc.timestamp };
}

/**
 * Entity-scoped passage resolver: prevents cross-entity citation spoofing.
 */
export function resolvePassageForEntity(
  docs: SourceDocument[],
  entityId: string,
  documentId: string,
  passageId: string
): { found: boolean; text?: string; timestamp?: string } {
  const doc = docs.find(
    (d) => d.documentId === documentId && d.entityId === entityId
  );
  if (!doc) return { found: false };
  const passage = doc.passages.find((p) => p.id === passageId);
  if (!passage) return { found: false };
  return { found: true, text: passage.text, timestamp: doc.timestamp };
}

/** Returns the sealed demo outcome samples for calibration display. */
export function getSealedOutcomesForDemo(): SealedOutcomeSample[] {
  return SYNTHETIC_SEALED_OUTCOMES;
}

/**
 * Source-aware market data fetcher.
 * Live mode NEVER silently falls back to synthetic data.
 */
export async function fetchNormalizedMarketData(
  symbolOrEntityId: string,
  mode: DataSourceMode = DATA_POLICY.defaultMode,
  preferredLiveProvider: "nse_mcp" | "yahoo" | "upstox" = "nse_mcp"
): Promise<NormalizedMarketRecord> {
  if (mode === "demo") {
    return syntheticProvider.fetchMarketRecord(symbolOrEntityId);
  }
  if (preferredLiveProvider === "upstox" || preferredLiveProvider === "yahoo") {
    return buildDisabledProviderRecord(symbolOrEntityId, preferredLiveProvider);
  }
  return nseMcpProvider.fetchMarketRecord(symbolOrEntityId);
}
