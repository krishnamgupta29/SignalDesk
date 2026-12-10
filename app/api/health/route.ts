import { NextResponse } from "next/server";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { DATA_POLICY } from "@/lib/data/provider-policy";

export async function GET() {
  const runtimeMode = process.env.GEMINI_API_KEY?.trim()
    ? "GEMINI_API_WITH_GUARD"
    : "LOCAL_DETERMINISTIC";

  let nseMcpReachable = false;
  let nseMcpError: string | undefined;

  if (DATA_POLICY.allowExternalMarketData) {
    const client = new Client({
      name: "signaldesk-health",
      version: "1.0.0",
    });
    const transport = new StreamableHTTPClientTransport(
      new URL(DATA_POLICY.nseMcpCmmktUrl),
      {
        requestInit: {
          signal: AbortSignal.timeout(3000),
        },
      }
    );
    try {
      await Promise.race([
        client.connect(transport),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("NSE MCP health timeout (3000ms)")), 3000)
        ),
      ]);
      nseMcpReachable = true;
    } catch (err) {
      nseMcpReachable = false;
      nseMcpError = err instanceof Error ? err.message : "Unreachable";
    } finally {
      await transport.close().catch(() => {});
    }
  } else {
    nseMcpError = "External market data disabled by policy";
  }

  return NextResponse.json({
    status: "ok",
    dataMode: DATA_POLICY.defaultMode,
    runtimeMode,
    nseMcpReachable,
    ...(nseMcpError ? { nseMcpError } : {}),
    serverTime: new Date().toISOString(),
  });
}
