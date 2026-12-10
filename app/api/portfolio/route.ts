import { NextRequest, NextResponse } from "next/server";
import { fetchNormalizedMarketData } from "@/lib/data/dataset-loader";
import { DATA_POLICY, DataSourceMode } from "@/lib/data/provider-policy";
import {
  getCachedLivePortfolioSnapshot,
  recordGoodLivePortfolioSnapshot,
} from "@/lib/data/snapshot-cache";
import {
  buildMultiStockLivePortfolio,
  getPaperPortfolio,
  PAPER_CAPITAL_INR,
  RISK_LIMITS,
} from "@/lib/portfolio/risk";

const ENTITY_REGEX = /^[A-Z0-9._-]{1,20}$/;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      selectedEntityId?: unknown;
      mode?: unknown;
      provider?: unknown;
      shockAdjustmentPct?: unknown;
    };

    let selectedEntityId: string | undefined;
    if (body.selectedEntityId !== undefined) {
      if (
        typeof body.selectedEntityId !== "string" ||
        !ENTITY_REGEX.test(body.selectedEntityId.trim().toUpperCase())
      ) {
        return NextResponse.json(
          {
            error: {
              code: "INVALID_ENTITY_ID",
              message: "selectedEntityId must match /^[A-Z0-9._-]{1,20}$/.",
            },
          },
          { status: 400 }
        );
      }
      selectedEntityId = body.selectedEntityId.trim().toUpperCase();
    }

    const mode: DataSourceMode = body.mode === "live" ? "live" : body.mode === "demo" ? "demo" : DATA_POLICY.defaultMode;
    const provider =
      body.provider === "upstox"
        ? "upstox"
        : body.provider === "yahoo"
          ? "yahoo"
          : "nse_mcp";

    const shockAdjustmentPct =
      typeof body.shockAdjustmentPct === "number" &&
      Number.isFinite(body.shockAdjustmentPct)
        ? Math.max(-50, Math.min(50, body.shockAdjustmentPct))
        : 0;

    if (mode === "live") {
      if (!selectedEntityId) {
        return NextResponse.json(
          {
            error: {
              code: "MISSING_ENTITY_ID",
              message: "selectedEntityId is required in live portfolio mode.",
            },
          },
          { status: 400 }
        );
      }

      const market = await fetchNormalizedMarketData(
        selectedEntityId,
        "live",
        provider
      );
      if (market.providerStatus !== "OK") {
        if (provider === "nse_mcp") {
          const cachedPort = getCachedLivePortfolioSnapshot();
          if (cachedPort) {
            return NextResponse.json(cachedPort, { status: 200 });
          }
        }
        return NextResponse.json(
          {
            error: {
              code: market.providerStatus,
              message:
                market.errorMessage ||
                `Live portfolio unavailable (${market.providerStatus}).`,
            },
          },
          { status: 503 }
        );
      }

      const livePortfolio = await buildMultiStockLivePortfolio(
        market,
        shockAdjustmentPct,
        provider
      );
      recordGoodLivePortfolioSnapshot(livePortfolio);
      return NextResponse.json(livePortfolio, { status: 200 });
    }

    const demoPortfolio = getPaperPortfolio(selectedEntityId, shockAdjustmentPct);
    return NextResponse.json(
      {
        portfolioMode: "SYNTHETIC_DEMO",
        providerName: "SyntheticDemoFixture (Fictional Entities)",
        paperCapitalInr: PAPER_CAPITAL_INR,
        policy: RISK_LIMITS,
        ...demoPortfolio,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "PORTFOLIO_ERROR",
          message: "Unable to compute paper portfolio.",
        },
      },
      { status: 500 }
    );
  }
}
