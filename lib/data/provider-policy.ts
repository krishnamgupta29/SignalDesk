/**
 * Isolated Provider & Data Policy Configuration
 * ---------------------------------------------------------------------------
 * Organizer clarification (9 Dec 2026): use live market data for the challenge.
 * Policy constraints:
 * 1. Official NSE MCP (no-auth Streamable HTTP endpoints):
 *    - Bhavcopy / historical EOD: https://mcp.nseindia.in/bhavcopy/cm/mcp
 *    - CM Market / delayed quotes: https://mcp.nseindia.in/cmmkt/mcp
 *    Informational / educational use only; no model training or fine-tuning.
 * 2. Upstox's published API usage policy prohibits educational and paper-trading
 *    platforms from displaying its API market data to users, including free and
 *    paid platforms. Keep it disabled for user-facing display.
 * 3. Yahoo Finance chart/search endpoints are undocumented/unofficial. This app
 *    has no supported public Yahoo market-data API configured, so Yahoo remains
 *    disabled with no opt-in switch.
 */

export type DataSourceMode = "demo" | "live";
export type LiveProviderId = "nse_mcp" | "yahoo" | "upstox";

export const DATA_POLICY = {
  defaultMode: (process.env.SIGNALDESK_DATA_MODE === "demo"
    ? "demo"
    : "live") as DataSourceMode,

  allowExternalMarketData:
    process.env.SIGNALDESK_DISABLE_EXTERNAL_DATA !== "true",

  /** Official NSE MCP endpoints (informational/educational, no-auth) */
  nseMcpBhavcopyUrl:
    process.env.NSE_MCP_BHAVCOPY_URL?.trim() ||
    "https://mcp.nseindia.in/bhavcopy/cm/mcp",
  nseMcpCmmktUrl:
    process.env.NSE_MCP_CMMKT_URL?.trim() ||
    "https://mcp.nseindia.in/cmmkt/mcp",

  /** Official RBI RSS endpoints (no-auth official Reserve Bank of India feeds) */
  rbiPressReleasesRssUrl:
    process.env.RBI_PRESS_RELEASES_RSS_URL?.trim() ||
    "https://www.rbi.org.in/pressreleases_rss.xml",
  rbiNotificationsRssUrl:
    process.env.RBI_NOTIFICATIONS_RSS_URL?.trim() ||
    "https://www.rbi.org.in/notifications_rss.xml",

  /** Disabled by Upstox published policy for educational/paper-trading apps */
  allowUpstoxUserDisplay: false,

  /** Undocumented Yahoo endpoints are never enabled in this application. */
  allowUnofficialYahoo: false,

  requestTimeoutMs: 8000,
  maxRetries: 1,
  maxMcpResponseBytes: 512 * 1024, // 512 KB cap
  cacheTtlMs: 5 * 60 * 1000,
  staleThresholdMs: 24 * 60 * 60 * 1000,
} as const;

