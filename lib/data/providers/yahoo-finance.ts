import {
  MarketDataProvider,
  NormalizedMarketRecord,
} from "@/lib/data/market-provider";
import { DATA_POLICY } from "@/lib/data/provider-policy";
import { PricePoint } from "@/lib/types";

interface CacheEntry {
  record: NormalizedMarketRecord;
  expiresAt: number;
}

const yahooCache = new Map<string, CacheEntry>();

function computeAnnualisedVolatilityPct(closes: number[]): number | null {
  if (closes.length < 3) return null;
  const logReturns: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    if (closes[i - 1] > 0 && closes[i] > 0) {
      logReturns.push(Math.log(closes[i] / closes[i - 1]));
    }
  }
  if (logReturns.length < 2) return null;
  const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;
  const variance =
    logReturns.reduce((acc, r) => acc + (r - mean) ** 2, 0) /
    (logReturns.length - 1);
  return Number((Math.sqrt(variance) * Math.sqrt(252) * 100).toFixed(2));
}

async function fetchWithRetry(
  url: string,
  timeoutMs: number,
  maxRetries: number
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          "User-Agent": "SignalDesk-Hackathon-Research/1.0",
          Accept: "application/json",
        },
        cache: "no-store",
      });
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`HTTP ${res.status}`);
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 250 * 2 ** attempt));
          continue;
        }
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 250 * 2 ** attempt));
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to reach Yahoo Finance chart endpoint.");
}

/**
 * Yahoo Finance Public Chart Adapter (NSE symbols, e.g. RELIANCE.NS, TCS.NS).
 * Data is delayed (~15m) and indicative; never claim real-time execution feeds.
 */
export class YahooFinanceIndiaProvider implements MarketDataProvider {
  readonly name = "YahooFinanceChartAPI (NSE Delayed)";

  async fetchMarketRecord(symbol: string): Promise<NormalizedMarketRecord> {
    const cleanSymbol = symbol.trim().toUpperCase();
    const yahooSymbol = cleanSymbol.endsWith(".NS")
      ? cleanSymbol
      : `${cleanSymbol}.NS`;
    const retrievalTimestamp = new Date().toISOString();

    if (!DATA_POLICY.allowExternalMarketData || !DATA_POLICY.allowUnofficialYahoo) {
      return {
        providerName: this.name,
        providerStatus: "DISABLED_BY_POLICY",
        mode: "LIVE_PROVIDER",
        entityId: cleanSymbol,
        symbol: yahooSymbol,
        sourceUrl: `https://finance.yahoo.com/quote/${encodeURIComponent(yahooSymbol)}`,
        sourceIdentifier: `yahoo:${yahooSymbol}`,
        dataTimestamp: retrievalTimestamp,
        retrievalTimestamp,
        exchange: "NSE",
        timezone: "Asia/Kolkata",
        currency: "INR",
        units: "INR_PER_SHARE",
        dataDelayStatus: "UNAVAILABLE",
        isStale: true,
        staleReason:
          "Yahoo Finance chart API is an undocumented/unofficial endpoint and is disabled in this application.",
        corporateActionAdjusted: false,
        corporateActionNote: "Not applicable (provider disabled).",
        lastPrice: null,
        priceChangePct: null,
        volatility30dPct: null,
        priceSeries: [],
        errorMessage:
          "Yahoo Finance chart endpoint is undocumented/unofficial and disabled: this app has no supported public Yahoo market-data API.",
      };
    }

    const cached = yahooCache.get(yahooSymbol);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.record;
    }

    const chartUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=3mo&interval=1d`;
    const benchUrl = `https://query1.finance.yahoo.com/v8/finance/chart/%5ENSEI?range=3mo&interval=1d`;

    try {
      const [stockRes, benchRes] = await Promise.all([
        fetchWithRetry(chartUrl, DATA_POLICY.requestTimeoutMs, DATA_POLICY.maxRetries),
        fetchWithRetry(benchUrl, DATA_POLICY.requestTimeoutMs, DATA_POLICY.maxRetries),
      ]);

      if (stockRes.status === 429) {
        return this.unavailableRecord(
          cleanSymbol,
          yahooSymbol,
          chartUrl,
          retrievalTimestamp,
          "RATE_LIMITED",
          "Upstream rate limit reached (HTTP 429). Retry shortly."
        );
      }

      if (!stockRes.ok) {
        return this.unavailableRecord(
          cleanSymbol,
          yahooSymbol,
          chartUrl,
          retrievalTimestamp,
          "UPSTREAM_ERROR",
          `Provider returned HTTP ${stockRes.status} for ${yahooSymbol}.`
        );
      }

      const stockJson = (await stockRes.json()) as {
        chart?: {
          result?: Array<{
            meta?: { regularMarketTime?: number; regularMarketPrice?: number };
            timestamp?: number[];
            indicators?: { quote?: Array<{ close?: Array<number | null> }> };
          }>;
        };
      };

      const benchJson = benchRes.ok
        ? ((await benchRes.json()) as {
            chart?: {
              result?: Array<{
                timestamp?: number[];
                indicators?: { quote?: Array<{ close?: Array<number | null> }> };
              }>;
            };
          })
        : null;

      const result = stockJson.chart?.result?.[0];
      const timestamps = result?.timestamp ?? [];
      const closes = result?.indicators?.quote?.[0]?.close ?? [];

      const benchMap = new Map<string, number>();
      const bResult = benchJson?.chart?.result?.[0];
      const bTs = bResult?.timestamp ?? [];
      const bCloses = bResult?.indicators?.quote?.[0]?.close ?? [];
      let benchBase: number | null = null;
      for (let i = 0; i < bTs.length; i++) {
        const c = bCloses[i];
        if (typeof c === "number" && Number.isFinite(c)) {
          if (benchBase === null) benchBase = c;
          const dateStr = new Date(bTs[i] * 1000).toISOString().slice(0, 10);
          benchMap.set(dateStr, Number(((c / benchBase) * 100).toFixed(2)));
        }
      }

      const priceSeries: PricePoint[] = [];
      let lastKnownBench = 100;
      for (let i = 0; i < timestamps.length; i++) {
        const c = closes[i];
        if (typeof c === "number" && Number.isFinite(c)) {
          const dateStr = new Date(timestamps[i] * 1000)
            .toISOString()
            .slice(0, 10);
          const bVal = benchMap.get(dateStr) ?? lastKnownBench;
          lastKnownBench = bVal;
          priceSeries.push({
            date: dateStr,
            close: Number(c.toFixed(2)),
            benchmark: bVal,
          });
        }
      }

      if (priceSeries.length === 0) {
        return this.unavailableRecord(
          cleanSymbol,
          yahooSymbol,
          chartUrl,
          retrievalTimestamp,
          "UPSTREAM_ERROR",
          `No valid daily bars returned for ${yahooSymbol}.`
        );
      }

      const latest = priceSeries[priceSeries.length - 1];
      const lookbackIdx = Math.max(0, priceSeries.length - 22);
      const baseClose = priceSeries[lookbackIdx].close;
      const priceChangePct =
        baseClose > 0
          ? Number((((latest.close - baseClose) / baseClose) * 100).toFixed(2))
          : null;

      const marketTimeMs = result?.meta?.regularMarketTime
        ? result.meta.regularMarketTime * 1000
        : Date.parse(latest.date);
      const dataTimestamp = new Date(marketTimeMs).toISOString();
      const isStale = Date.now() - marketTimeMs > DATA_POLICY.staleThresholdMs;

      const record: NormalizedMarketRecord = {
        providerName: this.name,
        providerStatus: "OK",
        mode: "LIVE_PROVIDER",
        entityId: cleanSymbol,
        symbol: yahooSymbol,
        sourceUrl: `https://finance.yahoo.com/quote/${encodeURIComponent(yahooSymbol)}`,
        sourceIdentifier: `yahoo:${yahooSymbol}`,
        dataTimestamp,
        retrievalTimestamp,
        exchange: "NSE",
        timezone: "Asia/Kolkata",
        currency: "INR",
        units: "INR_PER_SHARE",
        dataDelayStatus: "DELAYED_15M",
        isStale,
        staleReason: isStale
          ? "Latest market bar is older than 24h (weekend/holiday or delayed feed)."
          : undefined,
        lastPrice: Number((result?.meta?.regularMarketPrice ?? latest.close).toFixed(2)),
        priceChangePct,
        volatility30dPct: computeAnnualisedVolatilityPct(
          priceSeries.slice(-30).map((p) => p.close)
        ),
        priceSeries,
      };

      yahooCache.set(yahooSymbol, {
        record,
        expiresAt: Date.now() + DATA_POLICY.cacheTtlMs,
      });
      return record;
    } catch (err) {
      return this.unavailableRecord(
        cleanSymbol,
        yahooSymbol,
        chartUrl,
        retrievalTimestamp,
        "UPSTREAM_ERROR",
        err instanceof Error ? err.message : "Live provider fetch failed."
      );
    }
  }

  private unavailableRecord(
    entityId: string,
    symbol: string,
    sourceUrl: string,
    retrievalTimestamp: string,
    providerStatus: NormalizedMarketRecord["providerStatus"],
    errorMessage: string
  ): NormalizedMarketRecord {
    return {
      providerName: this.name,
      providerStatus,
      mode: "LIVE_PROVIDER",
      entityId,
      symbol,
      sourceUrl,
      sourceIdentifier: `yahoo:${symbol}`,
      dataTimestamp: retrievalTimestamp,
      retrievalTimestamp,
      exchange: "NSE",
      timezone: "Asia/Kolkata",
      currency: "INR",
      units: "INR_PER_SHARE",
      dataDelayStatus: "UNAVAILABLE",
      isStale: true,
      staleReason: errorMessage,
      lastPrice: null,
      priceChangePct: null,
      volatility30dPct: null,
      priceSeries: [],
      errorMessage,
    };
  }
}

