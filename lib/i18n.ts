import { Language } from "@/lib/types";

export const UI_COPY = {
  en: {
    tagline: "Evidence first. Uncertainty visible.",
    subTagline: "Educational Research · Paper Portfolio Only",
    paperBanner:
      "Educational research only — no investment advice, no promised returns, no real trades or brokerage connection.",
    demoMode: "Demo Fixture",
    liveMode: "Live Market (NSE)",
    loadSymbol: "Load Symbol",
    symbolPlaceholder: "NSE Symbol (e.g. RELIANCE)",
    delayed1_3m: "Delayed (NSE states ~1–3 min)",
    delayed15m: "Delayed ~15 min",
    endOfDay: "End of Day",
    syntheticFixture: "SYNTHETIC DEMO FIXTURE",
    unavailable: "Unavailable",
    staleData: "Stale Data",
    retrievedAt: "Retrieved",
    retry: "Retry",
    refreshing: "Refreshing...",
    engineDisclosure: "Engine Disclosure",
    noApiKeyNote: "Not investment advice. No brokerage connection.",
    inspectNextTitle: "What should I inspect next?",
    inspectNextBody:
      "1) Click a cited claim in Research to inspect its exact passage → 2) Review Forecast probability & Brier notes → 3) Test live feed shocks & prompt-injection defence in Shock Lab.",
    openResearch: "Open Research",
    openShockLab: "Open Shock Lab",
    nav: {
      overview: "Overview",
      research: "Research",
      forecasts: "Forecasts",
      portfolio: "Portfolio",
      "shock-lab": "Shock Lab",
      methodology: "Methodology",
    },
    status: {
      Verified: "Verified",
      Unverified: "Unverified",
      Quarantined: "Quarantined",
    },
  },
  hi: {
    tagline: "प्रमाण पहले। अनिश्चितता स्पष्ट।",
    subTagline: "शैक्षणिक शोध · केवल पेपर पोर्टफोलियो",
    paperBanner:
      "केवल शैक्षणिक शोध — कोई निवेश सलाह नहीं, रिटर्न का कोई वादा नहीं, और कोई वास्तविक ट्रेड या ब्रोकरेज कनेक्शन नहीं।",
    demoMode: "डेमो फ़िक्स्चर",
    liveMode: "लाइव बाज़ार (NSE)",
    loadSymbol: "सिंबल लोड करें",
    symbolPlaceholder: "NSE सिंबल (जैसे RELIANCE)",
    delayed1_3m: "विलंबित (NSE के अनुसार ~1–3 मिनट)",
    delayed15m: "~15 मिनट विलंबित",
    endOfDay: "दिन के अंत का डेटा (EOD)",
    syntheticFixture: "सिंथेटिक डेमो फ़िक्स्चर",
    unavailable: "अनुपलब्ध",
    staleData: "पुराना डेटा",
    retrievedAt: "प्राप्त समय",
    retry: "पुनः प्रयास करें",
    refreshing: "रीफ्रेश हो रहा है...",
    engineDisclosure: "इंजन विवरण",
    noApiKeyNote: "निवेश सलाह नहीं। कोई ब्रोकरेज कनेक्शन नहीं।",
    inspectNextTitle: "आगे क्या जांचें?",
    inspectNextBody:
      "1) रिसर्च में किसी दावे पर क्लिक कर स्रोत पढ़ें → 2) पूर्वानुमान संभावना और ब्रियर नोट्स देखें → 3) शॉक लैब में नई खबर या अफ़वाह का परीक्षण करें।",
    openResearch: "रिसर्च देखें",
    openShockLab: "शॉक लैब खोलें",
    nav: {
      overview: "अवलोकन",
      research: "शोध",
      forecasts: "पूर्वानुमान",
      portfolio: "पोर्टफोलियो",
      "shock-lab": "शॉक लैब",
      methodology: "कार्यप्रणाली",
    },
    status: {
      Verified: "सत्यापित",
      Unverified: "अपुष्ट",
      Quarantined: "क्वारंटीन",
    },
  },
} as const;

export function t(lang: Language) {
  return UI_COPY[lang];
}
