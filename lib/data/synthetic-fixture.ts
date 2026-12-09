import {
  EntityProfile,
  SealedOutcomeSample,
  SourceDocument,
} from "@/lib/types";

/**
 * SYNTHETIC DEMONSTRATION FIXTURE
 * -------------------------------------------------------------------------
 * No organiser dataset has been placed in /data/organiser yet.
 * All entities, prices, dates, and passages below are strictly synthetic
 * and fictional for hackathon checkpoint & demonstration purposes.
 * Do NOT treat these numbers as real market facts.
 */

export const DATASET_MODE = "SYNTHETIC_DEMO" as const;
export const DATASET_CUTOFF = "2026-09-30T16:00:00+05:30";

export const SYNTHETIC_ENTITIES: EntityProfile[] = [
  {
    id: "A17",
    displayName: "Company A17",
    sector: "Industrials & Logistics (Synthetic)",
    sectorHi: "औद्योगिक और लॉजिस्टिक्स (सिंथेटिक)",
    summary:
      "Mid-cap freight corridor & warehousing operator in the synthetic fixture. Shows steady capacity expansion offset by elevated diesel & lease costs.",
    summaryHi:
      "सिंथेटिक डेमो में मिड-कैप फ्रेट और वेयरहाउसिंग कंपनी। क्षमता विस्तार स्थिर है, लेकिन ईंधन और लीज़ लागत दबाव में हैं।",
    lastPrice: 418.5,
    priceChangePct: 2.4,
    benchmarkChangePct: 1.1,
    volatility30dPct: 24.6,
    priceSeries: [
      { date: "2026-08-18", close: 392.0, benchmark: 100.0 },
      { date: "2026-08-25", close: 398.5, benchmark: 100.4 },
      { date: "2026-09-01", close: 404.0, benchmark: 101.2 },
      { date: "2026-09-08", close: 399.0, benchmark: 100.6 },
      { date: "2026-09-15", close: 409.5, benchmark: 101.4 },
      { date: "2026-09-22", close: 412.0, benchmark: 101.9 },
      { date: "2026-09-30", close: 418.5, benchmark: 102.2 },
    ],
  },
  {
    id: "B04",
    displayName: "Company B04",
    sector: "Consumer Staples (Synthetic)",
    sectorHi: "उपभोक्ता आवश्यक वस्तुएं (सिंथेटिक)",
    summary:
      "Regional packaged food & dairy distributor in the synthetic fixture. Rural volume recovery is visible, while raw milk inflation compresses gross margins.",
    summaryHi:
      "सिंथेटिक डेमो में क्षेत्रीय पैकेज्ड फूड और डेयरी वितरक। ग्रामीण मांग में सुधार है, लेकिन कच्चे दूध की महंगाई से मार्जिन पर दबाव है।",
    lastPrice: 742.0,
    priceChangePct: -1.3,
    benchmarkChangePct: 1.1,
    volatility30dPct: 18.2,
    priceSeries: [
      { date: "2026-08-18", close: 758.0, benchmark: 100.0 },
      { date: "2026-08-25", close: 755.5, benchmark: 100.4 },
      { date: "2026-09-01", close: 751.0, benchmark: 101.2 },
      { date: "2026-09-08", close: 749.0, benchmark: 100.6 },
      { date: "2026-09-15", close: 744.0, benchmark: 101.4 },
      { date: "2026-09-22", close: 746.5, benchmark: 101.9 },
      { date: "2026-09-30", close: 742.0, benchmark: 102.2 },
    ],
  },
  {
    id: "C12",
    displayName: "Company C12",
    sector: "Specialty Chemicals (Synthetic)",
    sectorHi: "स्पेशलिटी केमिकल्स (सिंथेटिक)",
    summary:
      "Export-oriented agro-intermediate manufacturer in the synthetic fixture. Order book visibility improved, though customer inventory destocking remains uneven.",
    summaryHi:
      "सिंथेटिक डेमो में निर्यात-आधारित केमिकल निर्माता। ऑर्डर बुक में सुधार है, पर ग्राहकों की इन्वेंट्री समायोजन अभी असमान है।",
    lastPrice: 1126.0,
    priceChangePct: 0.8,
    benchmarkChangePct: 1.1,
    volatility30dPct: 29.4,
    priceSeries: [
      { date: "2026-08-18", close: 1094.0, benchmark: 100.0 },
      { date: "2026-08-25", close: 1102.0, benchmark: 100.4 },
      { date: "2026-09-01", close: 1118.0, benchmark: 101.2 },
      { date: "2026-09-08", close: 1098.0, benchmark: 100.6 },
      { date: "2026-09-15", close: 1115.0, benchmark: 101.4 },
      { date: "2026-09-22", close: 1121.0, benchmark: 101.9 },
      { date: "2026-09-30", close: 1126.0, benchmark: 102.2 },
    ],
  },
];

export const SYNTHETIC_DOCUMENTS: SourceDocument[] = [
  // Company A17 Documents
  {
    documentId: "DOC-A17-FILING-Q2",
    entityId: "A17",
    sourceType: "Filing",
    trustTier: "Primary",
    timestamp: "2026-09-24T17:15:00+05:30",
    title: "Company A17 — Q2 Operational & Financial Disclosure (Synthetic)",
    origin: "Anonymised Exchange Filing Archive",
    passages: [
      {
        id: "P1",
        label: "Section 2.1 · Revenue & Utilisation",
        text: "Total freight tonnage handled in Q2 rose 11.4% year-on-year to 4.82 million metric tonnes, supported by 84% average hub utilisation across the western corridor.",
      },
      {
        id: "P2",
        label: "Section 3.4 · Margin & Fuel Costs",
        text: "Operating EBITDA margin narrowed by 90 bps to 16.2% compared with 17.1% a year earlier, primarily due to a 6.8% increase in contracted diesel pass-through lag and new hub lease amortisation.",
      },
      {
        id: "P3",
        label: "Section 4.2 · Debt & Capex",
        text: "Net debt-to-EBITDA stands at 1.45x as of September 2026; management reiterated full-year capex guidance of ₹240 crore without incremental equity dilution.",
      },
    ],
  },
  {
    documentId: "DOC-A17-PRICE-09",
    entityId: "A17",
    sourceType: "Price",
    trustTier: "MarketData",
    timestamp: "2026-09-30T15:30:00+05:30",
    title: "Company A17 — 30-Day Price & Volatility Snapshot (Synthetic)",
    origin: "Frozen Dataset Price Feed",
    passages: [
      {
        id: "P1",
        label: "Price Summary",
        text: "Company A17 closed at ₹418.50 on 2026-09-30, up +2.4% over the trailing 30 days versus +1.1% for the Synthetic Mid-Cap Benchmark, with 30-day annualised volatility at 24.6%.",
      },
    ],
  },
  {
    documentId: "DOC-A17-NEWS-01",
    entityId: "A17",
    sourceType: "News",
    trustTier: "VerifiedNews",
    timestamp: "2026-09-27T11:20:00+05:30",
    title: "Western Logistics Hub Phase-2 Commissioning Note (Synthetic)",
    origin: "Verified Financial Wire (Anonymised)",
    passages: [
      {
        id: "P1",
        label: "Lead Paragraph",
        text: "Company A17 commissioned two automated cross-docking bays on 26 September, adding 14% sorting capacity ahead of the Q3 festive shipping window.",
      },
      {
        id: "P2",
        label: "Analyst Caution",
        text: "Independent logistics trackers noted that two competing regional carriers also added capacity on the same highway stretch, potentially limiting near-term freight rate hikes.",
      },
    ],
  },
  {
    documentId: "DOC-A17-SENT-01",
    entityId: "A17",
    sourceType: "Sentiment",
    trustTier: "SocialUnverified",
    timestamp: "2026-09-29T19:45:00+05:30",
    title: "Retail Forum Chatter — Company A17 (Synthetic)",
    origin: "Anonymised Public Social Feed",
    passages: [
      {
        id: "P1",
        label: "Post #441",
        text: "Several retail threads highlight the new cross-docking bays positively, though unverified accounts also speculated about an unconfirmed bonus issue with zero filing support.",
      },
    ],
  },

  // Company B04 Documents
  {
    documentId: "DOC-B04-FILING-Q2",
    entityId: "B04",
    sourceType: "Filing",
    trustTier: "Primary",
    timestamp: "2026-09-22T18:00:00+05:30",
    title: "Company B04 — Q2 Trading & Margin Update (Synthetic)",
    origin: "Anonymised Exchange Filing Archive",
    passages: [
      {
        id: "P1",
        label: "Section 1.3 · Rural Volume",
        text: "Packaged staples volume grew 6.2% YoY led by tier-3 and rural distribution expansion (+1,400 new retail outlets added in Q2).",
      },
      {
        id: "P2",
        label: "Section 2.5 · Input Cost Pressure",
        text: "Raw milk and edible oil procurement prices rose 8.4% YoY, compressing gross margin by 140 bps to 28.9% despite selective 2% MRP revisions.",
      },
    ],
  },
  {
    documentId: "DOC-B04-PRICE-09",
    entityId: "B04",
    sourceType: "Price",
    trustTier: "MarketData",
    timestamp: "2026-09-30T15:30:00+05:30",
    title: "Company B04 — 30-Day Price & Volatility Snapshot (Synthetic)",
    origin: "Frozen Dataset Price Feed",
    passages: [
      {
        id: "P1",
        label: "Price Summary",
        text: "Company B04 closed at ₹742.00 on 2026-09-30 (-1.3% over 30 days vs +1.1% benchmark), with lower 30-day annualised volatility of 18.2%.",
      },
    ],
  },

  // Company C12 Documents
  {
    documentId: "DOC-C12-FILING-Q2",
    entityId: "C12",
    sourceType: "Filing",
    trustTier: "Primary",
    timestamp: "2026-09-25T16:45:00+05:30",
    title: "Company C12 — Export Order Book & Capacity Note (Synthetic)",
    origin: "Anonymised Exchange Filing Archive",
    passages: [
      {
        id: "P1",
        label: "Section 1.1 · Order Book",
        text: "Export order backlog rose 9.5% QoQ to ₹610 crore, driven by two multi-quarter agro-intermediate supply contracts.",
      },
      {
        id: "P2",
        label: "Section 3.1 · Destocking & FX Risk",
        text: "Management flagged that European customer inventory destocking remains uneven and a 3% rupee appreciation could trim export realisation by 45 bps.",
      },
    ],
  },
  {
    documentId: "DOC-C12-PRICE-09",
    entityId: "C12",
    sourceType: "Price",
    trustTier: "MarketData",
    timestamp: "2026-09-30T15:30:00+05:30",
    title: "Company C12 — 30-Day Price & Volatility Snapshot (Synthetic)",
    origin: "Frozen Dataset Price Feed",
    passages: [
      {
        id: "P1",
        label: "Price Summary",
        text: "Company C12 closed at ₹1,126.00 on 2026-09-30 (+0.8% over 30 days vs +1.1% benchmark), with elevated 30-day volatility of 29.4%.",
      },
    ],
  },
];

/**
 * Illustrative sealed outcome samples for Brier Score demonstration ONLY.
 * Never used during live analysis; strictly synthetic and labelled as such.
 */
export const SYNTHETIC_SEALED_OUTCOMES: SealedOutcomeSample[] = [
  {
    id: "SEALED-DEMO-01",
    entityId: "A17",
    horizon: "Prior 30D Window (Synthetic)",
    predictedProb: 0.62,
    actualOutcome: 1,
    isSyntheticIllustration: true,
    note: "Synthetic backtest example: outperformance occurred (+1.3% vs benchmark).",
  },
  {
    id: "SEALED-DEMO-02",
    entityId: "B04",
    horizon: "Prior 30D Window (Synthetic)",
    predictedProb: 0.44,
    actualOutcome: 0,
    isSyntheticIllustration: true,
    note: "Synthetic backtest example: underperformance occurred (-2.4% vs benchmark).",
  },
  {
    id: "SEALED-DEMO-03",
    entityId: "C12",
    horizon: "Prior 30D Window (Synthetic)",
    predictedProb: 0.55,
    actualOutcome: 0,
    isSyntheticIllustration: true,
    note: "Synthetic backtest example: flat-to-negative relative return (-0.3% vs benchmark).",
  },
];
