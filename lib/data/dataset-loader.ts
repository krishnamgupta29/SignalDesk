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
import { UpstoxProvider } from "@/lib/data/providers/upstox";
import { YahooFinanceIndiaProvider } from "@/lib/data/providers/yahoo-finance";
import { EntityProfile, SealedOutcomeSample, SourceDocument } from "@/lib/types";

const syntheticProvider = new SyntheticDemoProvider();
const nseMcpProvider = new NseMcpProvider();
const yahooProvider = new YahooFinanceIndiaProvider();
const upstoxProvider = new UpstoxProvider();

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

export function getEntities(): EntityProfile[] {
  return SYNTHETIC_ENTITIES;
}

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

export function isValidIsoTimestamp(timestampIso: string): boolean {
  if (typeof timestampIso !== "string" || timestampIso.trim().length < 10) {
    return false;
  }
  const parsed = Date.parse(timestampIso);
  return !Number.isNaN(parsed);
}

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
  if (preferredLiveProvider === "upstox") {
    return upstoxProvider.fetchMarketRecord(symbolOrEntityId);
  }
  if (preferredLiveProvider === "yahoo") {
    return yahooProvider.fetchMarketRecord(symbolOrEntityId);
  }
  return nseMcpProvider.fetchMarketRecord(symbolOrEntityId);
}
