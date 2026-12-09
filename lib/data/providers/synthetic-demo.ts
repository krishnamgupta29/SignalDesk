import {
  MarketDataProvider,
  NormalizedMarketRecord,
} from "@/lib/data/market-provider";
import {
  DATASET_CUTOFF,
  SYNTHETIC_ENTITIES,
} from "@/lib/data/synthetic-fixture";

export class SyntheticDemoProvider implements MarketDataProvider {
  readonly name = "SyntheticDemoFixture (Fictional Entities)";

  async fetchMarketRecord(entityId: string): Promise<NormalizedMarketRecord> {
    const entity = SYNTHETIC_ENTITIES.find(
      (e) => e.id.toUpperCase() === entityId.trim().toUpperCase()
    );
    const retrievalTimestamp = DATASET_CUTOFF;

    if (!entity) {
      return {
        providerName: this.name,
        providerStatus: "UPSTREAM_ERROR",
        mode: "SYNTHETIC_DEMO",
        entityId,
        symbol: entityId,
        sourceUrl: "local://lib/data/synthetic-fixture.ts",
        sourceIdentifier: `synthetic:${entityId}`,
        dataTimestamp: DATASET_CUTOFF,
        retrievalTimestamp,
        exchange: "SYNTHETIC",
        timezone: "Asia/Kolkata",
        currency: "INR",
        units: "INR_PER_SHARE",
        dataDelayStatus: "UNAVAILABLE",
        isStale: true,
        staleReason: `Unknown synthetic entity ID: ${entityId}`,
        lastPrice: null,
        priceChangePct: null,
        volatility30dPct: null,
        priceSeries: [],
        errorMessage: `Unknown synthetic entity ID: ${entityId}`,
      };
    }

    return {
      providerName: this.name,
      providerStatus: "OK",
      mode: "SYNTHETIC_DEMO",
      entityId: entity.id,
      symbol: entity.id,
      sourceUrl: "local://lib/data/synthetic-fixture.ts",
      sourceIdentifier: `synthetic:${entity.id}`,
      dataTimestamp: DATASET_CUTOFF,
      retrievalTimestamp,
      exchange: "SYNTHETIC",
      timezone: "Asia/Kolkata",
      currency: "INR",
      units: "INR_PER_SHARE",
      dataDelayStatus: "SYNTHETIC_FIXTURE",
      isStale: false,
      lastPrice: entity.lastPrice,
      priceChangePct: entity.priceChangePct,
      volatility30dPct: entity.volatility30dPct,
      priceSeries: entity.priceSeries,
    };
  }
}
