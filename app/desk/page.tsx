import { analyzeEntity } from "@/lib/analysis/engine";
import {
  fetchNormalizedMarketData,
  getEntities,
} from "@/lib/data/dataset-loader";
import {
  getPaperPortfolio,
  PAPER_CAPITAL_INR,
  RISK_LIMITS,
} from "@/lib/portfolio/risk";
import { PortfolioResponseDTO } from "@/lib/types";
import { SignalDeskApp } from "@/components/SignalDeskApp";

export default async function DeskPage() {
  const entities = getEntities();
  const initialEntityId = entities[0].id;
  const initialAnalysis = analyzeEntity(initialEntityId);
  const initialMarketRecord = await fetchNormalizedMarketData(
    initialEntityId,
    "demo"
  );
  const rawPortfolio = getPaperPortfolio(initialEntityId, 0);
  const initialPortfolio: PortfolioResponseDTO = {
    portfolioMode: "SYNTHETIC_DEMO",
    providerName: "SyntheticDemoFixture (Fictional Entities)",
    paperCapitalInr: PAPER_CAPITAL_INR,
    policy: RISK_LIMITS,
    ...rawPortfolio,
  };

  return (
    <SignalDeskApp
      demoEntities={entities}
      initialEntityId={initialEntityId}
      initialAnalysis={initialAnalysis}
      initialMarketRecord={initialMarketRecord}
      initialPortfolio={initialPortfolio}
    />
  );
}
