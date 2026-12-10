import fs from "node:fs";
import path from "node:path";
import { NormalizedMarketRecord } from "@/lib/data/market-provider";
import { PortfolioResponseDTO } from "@/lib/types";

const memoryMarketSnapshots = new Map<string, NormalizedMarketRecord>();
let memoryPortfolioSnapshot: PortfolioResponseDTO | null = null;
let diskSnapshotLoaded = false;

function loadDiskSnapshotsOnce(): void {
  if (diskSnapshotLoaded) return;
  diskSnapshotLoaded = true;
  try {
    const filePath = path.join(process.cwd(), "outputs", "snapshot.json");
    if (!fs.existsSync(filePath)) return;
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
      markets?: Record<string, NormalizedMarketRecord>;
      portfolio?: PortfolioResponseDTO | null;
    };
    if (raw.markets && typeof raw.markets === "object") {
      for (const [sym, rec] of Object.entries(raw.markets)) {
        if (
          rec &&
          rec.mode === "LIVE_PROVIDER" &&
          rec.providerStatus === "OK"
        ) {
          memoryMarketSnapshots.set(sym.toUpperCase(), rec);
        }
      }
    }
    if (
      raw.portfolio &&
      raw.portfolio.portfolioMode === "LIVE_PROVIDER"
    ) {
      memoryPortfolioSnapshot = raw.portfolio;
    }
  } catch {
    // Ignore missing or unreadable snapshot file
  }
}

export function recordGoodLiveMarketSnapshot(
  record: NormalizedMarketRecord
): void {
  if (record.mode === "LIVE_PROVIDER" && record.providerStatus === "OK") {
    memoryMarketSnapshots.set(record.symbol.toUpperCase(), record);
  }
}

export function getCachedLiveMarketSnapshot(
  symbol: string
): NormalizedMarketRecord | null {
  loadDiskSnapshotsOnce();
  const rec = memoryMarketSnapshots.get(symbol.toUpperCase());
  if (!rec || rec.mode !== "LIVE_PROVIDER") return null;
  return {
    ...rec,
    dataDelayStatus: "SNAPSHOT_CACHED",
    isStale: true,
    staleReason: `Serving last-good live NSE snapshot from ${rec.retrievalTimestamp} because live NSE MCP is temporarily unreachable.`,
    freshnessDetail: `SNAPSHOT_CACHED (captured ${rec.retrievalTimestamp})`,
  };
}

export function recordGoodLivePortfolioSnapshot(
  portfolio: PortfolioResponseDTO
): void {
  if (portfolio.portfolioMode === "LIVE_PROVIDER") {
    memoryPortfolioSnapshot = portfolio;
  }
}

export function getCachedLivePortfolioSnapshot(): PortfolioResponseDTO | null {
  loadDiskSnapshotsOnce();
  if (!memoryPortfolioSnapshot) return null;
  return {
    ...memoryPortfolioSnapshot,
    providerName: `${memoryPortfolioSnapshot.providerName} (SNAPSHOT_CACHED)`,
    rebalanceNotes: [
      ...memoryPortfolioSnapshot.rebalanceNotes,
      "SNAPSHOT_CACHED: Serving last-good live portfolio snapshot because live NSE MCP is temporarily unavailable.",
    ],
  };
}
