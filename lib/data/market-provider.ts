import { PricePoint } from "@/lib/types";

export type DataDelayStatus =
  | "DELAYED_1_3M"
  | "DELAYED_15M"
  | "END_OF_DAY"
  | "SNAPSHOT_CACHED"
  | "SYNTHETIC_FIXTURE"
  | "UNAVAILABLE";

export type ProviderHealthStatus =
  | "OK"
  | "NOT_CONFIGURED"
  | "DISABLED_BY_POLICY"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR";

export interface NormalizedMarketRecord {
  providerName: string;
  providerStatus: ProviderHealthStatus;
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
  dataDelayStatus: DataDelayStatus;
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

export interface MarketDataProvider {
  readonly name: string;
  fetchMarketRecord(symbolOrEntityId: string): Promise<NormalizedMarketRecord>;
}
