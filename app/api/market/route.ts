import { NextRequest, NextResponse } from "next/server";
import { fetchNormalizedMarketData } from "@/lib/data/dataset-loader";
import { DATA_POLICY, DataSourceMode } from "@/lib/data/provider-policy";

const SYMBOL_REGEX = /^[A-Z0-9._-]{1,20}$/;

export async function GET(req: NextRequest) {
  const entityId = req.nextUrl.searchParams.get("entityId")?.trim().toUpperCase();
  const modeParam = req.nextUrl.searchParams.get("mode");
  const providerParam = req.nextUrl.searchParams.get("provider");

  if (!entityId || !SYMBOL_REGEX.test(entityId)) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_ENTITY_ID",
          message: "Query param entityId must match /^[A-Z0-9._-]{1,20}$/.",
        },
      },
      { status: 400 }
    );
  }

  const mode: DataSourceMode = modeParam === "live" ? "live" : modeParam === "demo" ? "demo" : DATA_POLICY.defaultMode;
  const provider =
    providerParam === "upstox"
      ? "upstox"
      : providerParam === "yahoo"
        ? "yahoo"
        : "nse_mcp";

  const record = await fetchNormalizedMarketData(entityId, mode, provider);
  const status = record.providerStatus === "OK" ? 200 : 503;
  return NextResponse.json(record, { status });
}
