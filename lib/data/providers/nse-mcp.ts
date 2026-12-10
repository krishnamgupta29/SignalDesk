import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import {
  MarketDataProvider,
  NormalizedMarketRecord,
} from "@/lib/data/market-provider";
import { DATA_POLICY } from "@/lib/data/provider-policy";
import {
  getCachedLiveMarketSnapshot,
  recordGoodLiveMarketSnapshot,
} from "@/lib/data/snapshot-cache";
import { PricePoint } from "@/lib/types";

const BHAVCOPY_ALLOWLIST = new Set([
  "get_stock_history",
  "get_index_history",
  "get_corporate_actions",
]);
const CMMKT_ALLOWLIST = new Set(["cm_get_stock_quote"]);

interface CacheEntry {
  record: NormalizedMarketRecord;
  expiresAt: number;
}

const nseMcpCache = new Map<string, CacheEntry>();

interface McpStockQuotePayload {
  updatedAt?: string;
  stock?: {
    symbol?: string;
    series?: string;
    lastTradedPrice?: number;
    perChange?: number;
    perChange30d?: number;
    latestTimestamp?: string;
  };
  error?: string;
}

interface McpStockHistoryPayload {
  symbol?: string;
  from_date?: string;
  to_date?: string;
  trading_days?: number;
  summary?: {
    first_close?: number;
    return_pct?: number;
    last_close?: number;
  };
  data?: Array<{
    symbol?: string;
    close?: number;
    date?: string;
  }>;
  error?: string;
}

interface McpIndexHistoryPayload {
  index?: string;
  data?: Array<{
    close?: number;
    date?: string;
  }>;
}

interface McpCorporateActionsPayload {
  symbol?: string;
  count?: number;
  actions?: Array<{
    subject?: string;
    exDate?: string;
  }>;
}

function parseMcpTextJson<T>(
  toolResult: { content?: Array<{ type?: string; text?: string }>; isError?: boolean },
  toolName: string
): T {
  if (toolResult.isError) {
    const errText = toolResult.content?.[0]?.text ?? `${toolName} returned isError=true`;
    throw new Error(errText.slice(0, 300));
  }
  const text = toolResult.content?.find((c) => c.type === "text")?.text;
  if (!text) {
    throw new Error(`${toolName} returned empty content.`);
  }
  if (Buffer.byteLength(text, "utf8") > DATA_POLICY.maxMcpResponseBytes) {
    throw new Error(`${toolName} response exceeded ${DATA_POLICY.maxMcpResponseBytes} bytes.`);
  }
  return JSON.parse(text) as T;
}

async function withTimeout<T>(
  operation: Promise<T>,
  timeoutMs: number,
  message: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callMcpWithRetry<T>(params: {
  endpointUrl: string;
  allowlist: Set<string>;
  calls: Array<{ name: string; arguments: Record<string, unknown> }>;
}): Promise<T[]> {
  for (const c of params.calls) {
    if (!params.allowlist.has(c.name)) {
      throw new Error("MCP tool \"" + c.name + "\" is not in the read-only allowlist.");
    }
  }

  const deadline = Date.now() + DATA_POLICY.requestTimeoutMs;
  let lastError: unknown;
  for (let attempt = 0; attempt <= DATA_POLICY.maxRetries; attempt++) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) break;

    const client = new Client({
      name: "signaldesk-server",
      version: "1.0.0",
    });
    const transport = new StreamableHTTPClientTransport(
      new URL(params.endpointUrl),
      {
        requestInit: {
          signal: AbortSignal.timeout(remainingMs),
        },
      }
    );

    try {
      const operation = (async () => {
        await client.connect(transport);
        const results: T[] = [];
        for (const c of params.calls) {
          const raw = (await client.callTool({
            name: c.name,
            arguments: c.arguments,
          })) as {
            content?: Array<{ type?: string; text?: string }>;
            isError?: boolean;
          };
          results.push(parseMcpTextJson<T>(raw, c.name));
        }
        return results;
      })();

      return await withTimeout(
        operation,
        remainingMs,
        "NSE MCP request timed out after " + DATA_POLICY.requestTimeoutMs + " ms."
      );
    } catch (err) {
      lastError = err;
      if (
        attempt < DATA_POLICY.maxRetries &&
        Date.now() + 300 < deadline
      ) {
        await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
      }
    } finally {
      await withTimeout(
        transport.close(),
        500,
        "Timed out closing the NSE MCP transport."
      ).catch(() => {});
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("NSE MCP request timed out after " + DATA_POLICY.requestTimeoutMs + " ms.");
}

/**
 * Shared single-tool MCP caller with read-only allowlist enforcement,
 * bounded timeout, retry, size cap, and guaranteed transport cleanup.
 */
export async function callSingleAllowedMcpTool<T>(
  endpointUrl: string,
  toolName: string,
  args: Record<string, unknown>
): Promise<T> {
  const allowlist = endpointUrl.includes("bhavcopy")
    ? BHAVCOPY_ALLOWLIST
    : CMMKT_ALLOWLIST;
  const [result] = await callMcpWithRetry<T>({
    endpointUrl,
    allowlist,
    calls: [{ name: toolName, arguments: args }],
  });
  return result;
}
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

/**
 * Official NSE MCP Provider (Server-side only).
 * Connects to NSE's documented no-auth Streamable HTTP MCP endpoints:
 * - CM Market (delayed quotes): cm_get_stock_quote
 * - Bhavcopy (EOD history + corporate actions): get_stock_history, get_index_history, get_corporate_actions
 * Informational/educational use only; never trains models on NSE data.
 */
export class NseMcpProvider implements MarketDataProvider {
  readonly name = "NSE Official MCP (Bhavcopy EOD + CM Market Delayed)";

  async fetchMarketRecord(symbol: string): Promise<NormalizedMarketRecord> {
    const cleanSymbol = symbol.trim().toUpperCase().replace(/\.NS$/i, "");
    const retrievalTimestamp = new Date().toISOString();

    if (!DATA_POLICY.allowExternalMarketData) {
      return this.unavailableRecord(
        cleanSymbol,
        retrievalTimestamp,
        "DISABLED_BY_POLICY",
        "External market data disabled by DATA_POLICY (SIGNALDESK_DISABLE_EXTERNAL_DATA=true)."
      );
    }

    const cached = nseMcpCache.get(cleanSymbol);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.record;
    }

    const todayDate = new Date();
    const today = todayDate.toISOString().slice(0, 10);
    const historyStartDate = new Date(todayDate);
    historyStartDate.setUTCMonth(historyStartDate.getUTCMonth() - 3);
    const historyFromDate = historyStartDate.toISOString().slice(0, 10);

    try {
      const [[quotePayload], [stockHist, indexHist, caPayload]] =
        await Promise.all([
          callMcpWithRetry<McpStockQuotePayload>({
            endpointUrl: DATA_POLICY.nseMcpCmmktUrl,
            allowlist: CMMKT_ALLOWLIST,
            calls: [
              { name: "cm_get_stock_quote", arguments: { symbol: cleanSymbol } },
            ],
          }),
          callMcpWithRetry<
            | McpStockHistoryPayload
            | McpIndexHistoryPayload
            | McpCorporateActionsPayload
          >({
            endpointUrl: DATA_POLICY.nseMcpBhavcopyUrl,
            allowlist: BHAVCOPY_ALLOWLIST,
            calls: [
              {
                name: "get_stock_history",
                arguments: { symbol: cleanSymbol, months: 3, endDate: today },
              },
              {
                name: "get_index_history",
                arguments: { indexName: "NIFTY 50", months: 3, endDate: today },
              },
              {
                name: "get_corporate_actions",
                arguments: {
                  symbol: cleanSymbol,
                  fromDate: historyFromDate,
                  toDate: today,
                },
              },
            ],
          }),
        ]);

      const hist = stockHist as McpStockHistoryPayload;
      const idx = indexHist as McpIndexHistoryPayload;
      const ca = caPayload as McpCorporateActionsPayload;

      if (quotePayload.error || !quotePayload.stock) {
        return this.unavailableRecord(
          cleanSymbol,
          retrievalTimestamp,
          "UPSTREAM_ERROR",
          quotePayload.error ||
            `Symbol ${cleanSymbol} not found in NSE CM Market quote.`
        );
      }

      if (
        quotePayload.stock.symbol &&
        quotePayload.stock.symbol.toUpperCase() !== cleanSymbol
      ) {
        return this.unavailableRecord(
          cleanSymbol,
          retrievalTimestamp,
          "UPSTREAM_ERROR",
          `Returned quote symbol (${quotePayload.stock.symbol}) did not match ${cleanSymbol}.`
        );
      }

      const rawBars = Array.isArray(hist.data)
        ? [...hist.data].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))
        : [];
      const rawIdxBars = Array.isArray(idx.data)
        ? [...idx.data].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))
        : [];
      const idxMap = new Map<string, number>();
      let idxBase: number | null = null;
      for (const b of rawIdxBars) {
        if (b.date && typeof b.close === "number" && Number.isFinite(b.close)) {
          if (idxBase === null) idxBase = b.close;
          idxMap.set(b.date, Number(((b.close / idxBase) * 100).toFixed(2)));
        }
      }

      const priceSeries: PricePoint[] = [];
      let lastBench = 100;
      for (const bar of rawBars) {
        if (
          bar.date &&
          !Number.isNaN(Date.parse(bar.date)) &&
          typeof bar.close === "number" &&
          Number.isFinite(bar.close) &&
          bar.close > 0
        ) {
          const bVal = idxMap.get(bar.date) ?? lastBench;
          lastBench = bVal;
          priceSeries.push({
            date: bar.date,
            close: Number(bar.close.toFixed(2)),
            benchmark: bVal,
          });
        }
      }

      const lastTraded = quotePayload.stock.lastTradedPrice;
      const lastPrice =
        typeof lastTraded === "number" && Number.isFinite(lastTraded)
          ? Number(lastTraded.toFixed(2))
          : (priceSeries[priceSeries.length - 1]?.close ?? null);

      const priceChangePct =
        typeof hist.summary?.return_pct === "number" &&
        Number.isFinite(hist.summary.return_pct)
          ? Number(hist.summary.return_pct.toFixed(2))
          : typeof quotePayload.stock.perChange30d === "number" &&
              Number.isFinite(quotePayload.stock.perChange30d)
            ? Number(quotePayload.stock.perChange30d.toFixed(2))
            : null;

      const dataTimestamp =
        quotePayload.updatedAt && !Number.isNaN(Date.parse(quotePayload.updatedAt))
          ? quotePayload.updatedAt
          : retrievalTimestamp;

      const caCount =
        typeof ca.count === "number" && Number.isFinite(ca.count)
          ? ca.count
          : Array.isArray(ca.actions)
            ? ca.actions.length
            : 0;
      const corporateActionFromDate = hist.from_date ?? historyFromDate;
      const corporateActionNote =
        caCount > 0
          ? `NSE Bhavcopy get_corporate_actions reported ${caCount} corporate action(s) between ${hist.from_date ?? corporateActionFromDate} and ${hist.to_date ?? today}; raw prices are unadjusted.`
          : `No corporate actions reported by NSE get_corporate_actions (${hist.from_date ?? corporateActionFromDate} to ${hist.to_date ?? today}); historical prices remain unadjusted.`;

      const quoteTsLabel =
        quotePayload.stock.latestTimestamp ?? dataTimestamp.slice(0, 19);
      const eodToDate = hist.to_date ?? priceSeries[priceSeries.length - 1]?.date ?? "N/A";

      const record: NormalizedMarketRecord = {
        providerName: this.name,
        providerStatus: "OK",
        mode: "LIVE_PROVIDER",
        entityId: cleanSymbol,
        symbol: cleanSymbol,
        sourceUrl: `${DATA_POLICY.nseMcpCmmktUrl} | ${DATA_POLICY.nseMcpBhavcopyUrl}`,
        sourceIdentifier: `nse-mcp:${cleanSymbol} (cm_get_stock_quote + get_stock_history)`,
        dataTimestamp,
        retrievalTimestamp,
        exchange: "NSE",
        timezone: "Asia/Kolkata",
        currency: "INR",
        units: "INR_PER_SHARE",
        dataDelayStatus: "DELAYED_1_3M",
        freshnessDetail: `CM Market Quote: Delayed (NSE states ~1–3 min, ts: ${quoteTsLabel}) · Bhavcopy History: EOD (${eodToDate})`,
        isStale:
          Date.now() - Date.parse(dataTimestamp) > DATA_POLICY.staleThresholdMs,
        corporateActionAdjusted: false,
        corporateActionNote,
        lastPrice,
        priceChangePct,
        volatility30dPct: computeAnnualisedVolatilityPct(
          priceSeries.slice(-30).map((p) => p.close)
        ),
        priceSeries,
      };

      nseMcpCache.set(cleanSymbol, {
        record,
        expiresAt: Date.now() + DATA_POLICY.cacheTtlMs,
      });
      recordGoodLiveMarketSnapshot(record);
      return record;
    } catch (err) {
      const cachedSnapshot = getCachedLiveMarketSnapshot(cleanSymbol);
      if (cachedSnapshot) {
        return cachedSnapshot;
      }
      return this.unavailableRecord(
        cleanSymbol,
        retrievalTimestamp,
        "UPSTREAM_ERROR",
        err instanceof Error
          ? `NSE MCP request failed: ${err.message}`
          : "NSE MCP request failed."
      );
    }
  }

  private unavailableRecord(
    symbol: string,
    retrievalTimestamp: string,
    providerStatus: NormalizedMarketRecord["providerStatus"],
    errorMessage: string
  ): NormalizedMarketRecord {
    return {
      providerName: this.name,
      providerStatus,
      mode: "LIVE_PROVIDER",
      entityId: symbol,
      symbol,
      sourceUrl: `${DATA_POLICY.nseMcpCmmktUrl} | ${DATA_POLICY.nseMcpBhavcopyUrl}`,
      sourceIdentifier: `nse-mcp:${symbol}`,
      dataTimestamp: retrievalTimestamp,
      retrievalTimestamp,
      exchange: "NSE",
      timezone: "Asia/Kolkata",
      currency: "INR",
      units: "INR_PER_SHARE",
      dataDelayStatus: "UNAVAILABLE",
      freshnessDetail: "NSE MCP endpoint unavailable.",
      isStale: true,
      staleReason: errorMessage,
      corporateActionAdjusted: false,
      corporateActionNote:
        "NSE historical prices may not be adjusted for splits/bonus issues.",
      lastPrice: null,
      priceChangePct: null,
      volatility30dPct: null,
      priceSeries: [],
      errorMessage,
    };
  }
}
