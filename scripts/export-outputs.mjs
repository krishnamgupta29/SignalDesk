import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const SYMBOLS = [
  "RELIANCE",
  "TCS",
  "INFY",
  "HDFCBANK",
  "ICICIBANK",
  "ITC",
  "SUNPHARMA",
  "LT",
];

const DISCLAIMER =
  "Educational research tool only — not investment advice. Paper portfolio only (no real money, no brokerage execution, no promised returns).";

const DATA_SOURCE_ENDPOINTS = {
  nseMcpCmmkt:
    process.env.NSE_MCP_CMMKT_URL?.trim() || "https://mcp.nseindia.in/cmmkt/mcp",
  nseMcpBhavcopy:
    process.env.NSE_MCP_BHAVCOPY_URL?.trim() ||
    "https://mcp.nseindia.in/bhavcopy/cm/mcp",
  nseAnnouncementsRss:
    "https://archives.nseindia.com/content/RSS/Online_announcements.xml",
  rbiPressReleasesRss:
    process.env.RBI_PRESS_RELEASES_RSS_URL?.trim() ||
    "https://www.rbi.org.in/pressreleases_rss.xml",
  rbiNotificationsRss:
    process.env.RBI_NOTIFICATIONS_RSS_URL?.trim() ||
    "https://www.rbi.org.in/notifications_rss.xml",
};

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Next.js server did not start in time for export.");
}

function csvEscape(val) {
  const s = val === null || val === undefined ? "" : String(val);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function main() {
  const port = 3600 + Math.floor(Math.random() * 200);
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverProc = spawn("npx", ["next", "start", "-p", String(port)], {
    cwd: process.cwd(),
    stdio: "ignore",
    shell: true,
  });

  try {
    await waitForServer(`${baseUrl}/api/market?entityId=A17&mode=demo`);

    const generatedAt = new Date().toISOString();
    const forecasts = [];
    const marketSnapshots = {};
    let runtimeMode = "LOCAL_DETERMINISTIC";

    for (const symbol of SYMBOLS) {
      const [mRes, aRes] = await Promise.all([
        fetch(`${baseUrl}/api/market?entityId=${symbol}&mode=live&provider=nse_mcp`),
        fetch(`${baseUrl}/api/analyze`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entityId: symbol,
            mode: "live",
            provider: "nse_mcp",
          }),
        }),
      ]);

      const market = await mRes.json();
      if (mRes.ok && market.providerStatus === "OK") {
        marketSnapshots[symbol] = market;
      }

      if (aRes.ok) {
        const analysis = await aRes.json();
        runtimeMode = analysis.engineMode ?? runtimeMode;
        forecasts.push({
          symbol,
          status: "OK",
          lastPriceInr: market.lastPrice ?? null,
          probabilityPct: analysis.forecast.probabilityPct,
          uncertaintyBandPct: analysis.forecast.uncertaintyBandPct,
          evidenceStrength: analysis.forecast.evidenceStrength,
          benchmark: analysis.forecast.benchmark,
          horizon: analysis.forecast.horizon,
          calibrationStatus: analysis.forecast.calibrationStatus,
          verifiedClaimsCount: analysis.verifiedClaimsCount,
          unverifiedClaimsCount: analysis.unverifiedClaimsCount,
          quarantinedCount: analysis.quarantinedCount,
          dataTimestamp: market.dataTimestamp ?? analysis.datasetCutoff,
        });
      } else {
        const errBody = await aRes.json().catch(() => ({}));
        forecasts.push({
          symbol,
          status: "UNAVAILABLE",
          error: errBody?.error?.message ?? `HTTP ${aRes.status}`,
        });
      }
    }

    const pRes = await fetch(`${baseUrl}/api/portfolio`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        selectedEntityId: "RELIANCE",
        mode: "live",
        provider: "nse_mcp",
        shockAdjustmentPct: 0,
      }),
    });
    const portfolioBody = await pRes.json();

    const outDir = path.join(process.cwd(), "outputs");
    fs.mkdirSync(outDir, { recursive: true });

    const commonMeta = {
      generatedAt,
      dataMode: "live",
      dataSourceEndpoints: DATA_SOURCE_ENDPOINTS,
      runtimeMode,
      horizon: "20 trading sessions",
      disclaimer: DISCLAIMER,
    };

    fs.writeFileSync(
      path.join(outDir, "forecasts.json"),
      JSON.stringify({ ...commonMeta, count: forecasts.length, forecasts }, null, 2),
      "utf8"
    );

    const csvHeader = [
      "generatedAt",
      "dataMode",
      "runtimeMode",
      "horizon",
      "symbol",
      "status",
      "lastPriceInr",
      "probabilityPct",
      "uncertaintyBandPct",
      "evidenceStrength",
      "benchmark",
      "calibrationStatus",
      "verifiedClaimsCount",
      "dataTimestamp",
      "disclaimer",
    ];
    const csvRows = [
      csvHeader.join(","),
      ...forecasts.map((f) =>
        [
          generatedAt,
          "live",
          runtimeMode,
          "20 trading sessions",
          f.symbol,
          f.status,
          f.lastPriceInr ?? "",
          f.probabilityPct ?? "",
          f.uncertaintyBandPct ?? "",
          f.evidenceStrength ?? "",
          f.benchmark ?? "",
          f.calibrationStatus ?? "",
          f.verifiedClaimsCount ?? "",
          f.dataTimestamp ?? "",
          DISCLAIMER,
        ]
          .map(csvEscape)
          .join(",")
      ),
    ];
    fs.writeFileSync(
      path.join(outDir, "forecasts.csv"),
      csvRows.join("\n") + "\n",
      "utf8"
    );

    fs.writeFileSync(
      path.join(outDir, "portfolio.json"),
      JSON.stringify({ ...commonMeta, portfolio: portfolioBody }, null, 2),
      "utf8"
    );

    fs.writeFileSync(
      path.join(outDir, "snapshot.json"),
      JSON.stringify(
        {
          ...commonMeta,
          markets: marketSnapshots,
          portfolio: pRes.ok ? portfolioBody : null,
        },
        null,
        2
      ),
      "utf8"
    );

    console.log(
      `Exported outputs/forecasts.json, outputs/forecasts.csv, outputs/portfolio.json, and outputs/snapshot.json (${forecasts.length} symbols, runtimeMode=${runtimeMode}).`
    );
  } finally {
    if (!serverProc.killed) {
      serverProc.kill();
    }
  }
}

main().catch((err) => {
  console.error("Export failed:", err);
  process.exit(1);
});
