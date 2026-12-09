import {
  MarketDataProvider,
  NormalizedMarketRecord,
} from "@/lib/data/market-provider";

/**
 * Upstox Developer API v2 Adapter — DISABLED BY POLICY.
 * Upstox's published API usage policy prohibits educational and paper-trading
 * platforms from displaying its API market data to users, including free and
 * paid platforms.
 */
export class UpstoxProvider implements MarketDataProvider {
  readonly name = "Upstox Developer API v2 (Disabled by Policy)";

  async fetchMarketRecord(symbol: string): Promise<NormalizedMarketRecord> {
    const cleanSymbol = symbol.trim().toUpperCase();
    const retrievalTimestamp = new Date().toISOString();

    return {
      providerName: this.name,
      providerStatus: "DISABLED_BY_POLICY",
      mode: "LIVE_PROVIDER",
      entityId: cleanSymbol,
      symbol: cleanSymbol,
      sourceUrl: "https://upstox.com/developer/api-documentation/",
      sourceIdentifier: `upstox:NSE_EQ:${cleanSymbol}`,
      dataTimestamp: retrievalTimestamp,
      retrievalTimestamp,
      exchange: "NSE",
      timezone: "Asia/Kolkata",
      currency: "INR",
      units: "INR_PER_SHARE",
      dataDelayStatus: "UNAVAILABLE",
      isStale: true,
      staleReason:
        "Disabled by policy: Upstox's published API usage policy prohibits educational and paper-trading platforms from displaying its market data to users.",
      corporateActionAdjusted: false,
      corporateActionNote: "Not applicable (provider disabled).",
      lastPrice: null,
      priceChangePct: null,
      volatility30dPct: null,
      priceSeries: [],
      errorMessage:
        "Upstox is disabled by policy: published Upstox terms prohibit educational and paper-trading platforms from displaying Upstox market data to users.",
    };
  }
}
