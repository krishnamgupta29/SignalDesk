import type { SourceDocument } from "../types";

export const MACRO_POLICY_RE =
  /\b(rbi|reserve\s+bank|repo\s+rate|reverse\s+repo|rate\s+hike|rate\s+cut|interest\s+rate|monetary\s+policy|mpc|inflation|cpi|gdp)\b/i;

export const CAUSAL_OR_NEWS_RE =
  /\b(because\s+of|due\s+to|caused\s+by|fraud|scam|ceo\s+resign|merger|acquisition|contract|order\s+win|earnings\s+leak)\b/i;

export interface CorporateActionRecord {
  symbol?: string;
  subject?: string;
  purpose?: string;
  exDate?: string;
}

/**
 * Checks whether any returned NSE corporate action matches:
 * 1. A recognized specific action type (never allows generic "corporate action" alone),
 * 2. Exact symbol match against act.symbol or responseSymbol (fails closed if missing),
 * 3. Exact exDate match if any ISO date (YYYY-MM-DD) is claimed.
 */
export function matchCorporateAction(
  actions: CorporateActionRecord[],
  claimText: string,
  expectedSymbol?: string,
  responseSymbol?: string
): CorporateActionRecord | null {
  if (!Array.isArray(actions) || actions.length === 0) return null;

  const actionTypes = [
    "split",
    "bonus",
    "dividend",
    "rights",
    "buyback",
    "agm",
    "egm",
  ];
  const claimedTypes = actionTypes.filter((t) =>
    new RegExp(`\\b${t}\\b`, "i").test(claimText)
  );
  // Require at least one recognized specific action type; fail closed on generic "corporate action"
  if (claimedTypes.length === 0) return null;

  const claimedDates = Array.from(
    claimText.matchAll(/\b(20\d{2}-\d{2}-\d{2})\b/g)
  ).map((m) => m[1]);

  const targetSym = expectedSymbol?.trim().toUpperCase();

  for (const act of actions) {
    if (targetSym) {
      const recordSym =
        act.symbol?.trim().toUpperCase() ||
        responseSymbol?.trim().toUpperCase();
      if (!recordSym || recordSym !== targetSym) {
        continue;
      }
    }

    const desc = `${act.subject ?? ""} ${act.purpose ?? ""}`.toLowerCase();
    const typeMatches = claimedTypes.some((t) =>
      new RegExp(`\\b${t}\\b`, "i").test(desc)
    );
    const dateMatches =
      claimedDates.length === 0 ||
      (typeof act.exDate === "string" &&
        claimedDates.some((d) => act.exDate!.slice(0, 10) === d));

    if (typeMatches && dateMatches) {
      return act;
    }
  }
  return null;
}

export interface QuoteFactValidation {
  ok: boolean;
  hasClaimedFact: boolean;
  matchedFields: string[];
  mismatchReason?: string;
}

/**
 * Parses and validates specific quote facts claimed in user text:
 * - LTP / price (within ±2%)
 * - Percentage change (within ±0.5 percentage points of intraday or 30D change)
 * - Date / time (YYYY-MM-DD or HH:MM substring match against quote timestamp)
 * If no specific quote numbers/timestamps are claimed, returns hasClaimedFact = false.
 */
export function validateQuoteFacts(
  stock: {
    lastTradedPrice: number;
    perChange?: number;
    perChange30d?: number;
    latestTimestamp?: string;
  },
  claimText: string,
  fallbackTimestamp: string
): QuoteFactValidation {
  const matchedFields: string[] = [];

  // 1. Claimed LTP
  const priceMatch = claimText.match(
    /(?:₹|rs\.?|inr|ltp|price(?:\s+at|\s+of|\s+is)?)\s*(\d+(?:,\d+)*(?:\.\d+)?)/i
  );
  if (priceMatch) {
    const claimed = Number(priceMatch[1].replace(/,/g, ""));
    if (
      !Number.isFinite(claimed) ||
      stock.lastTradedPrice <= 0 ||
      Math.abs(claimed - stock.lastTradedPrice) / stock.lastTradedPrice > 0.02
    ) {
      return {
        ok: false,
        hasClaimedFact: true,
        matchedFields,
        mismatchReason: `Claimed price (${priceMatch[0]}) does not match NSE CM Market LTP (₹${stock.lastTradedPrice.toFixed(2)}).`,
      };
    }
    matchedFields.push("price");
  }

  // 2. Claimed percentage change
  const pctMatch = claimText.match(/([+-]?\d+(?:\.\d+)?)\s*%/);
  if (pctMatch) {
    const claimedPct = Number(pctMatch[1]);
    const hasIntraday =
      typeof stock.perChange === "number" && Number.isFinite(stock.perChange);
    const has30d =
      typeof stock.perChange30d === "number" &&
      Number.isFinite(stock.perChange30d);
    const matchesIntraday =
      hasIntraday &&
      Math.abs(claimedPct - stock.perChange!) <= 0.5 &&
      (Math.abs(claimedPct) <= 0.1 ||
        Math.sign(claimedPct) === Math.sign(stock.perChange!));
    const matches30d =
      has30d &&
      Math.abs(claimedPct - stock.perChange30d!) <= 0.5 &&
      (Math.abs(claimedPct) <= 0.1 ||
        Math.sign(claimedPct) === Math.sign(stock.perChange30d!));

    if (!Number.isFinite(claimedPct) || (!matchesIntraday && !matches30d)) {
      return {
        ok: false,
        hasClaimedFact: true,
        matchedFields,
        mismatchReason: `Claimed percentage change (${pctMatch[0]}) does not match NSE CM Market intraday (${hasIntraday ? `${stock.perChange!.toFixed(2)}%` : "N/A"}) or 30D (${has30d ? `${stock.perChange30d!.toFixed(2)}%` : "N/A"}) change.`,
      };
    }
    matchedFields.push("percentage change");
  }

  // 3. Claimed date or time
  const quoteTs = stock.latestTimestamp ?? fallbackTimestamp;
  const dateMatch = claimText.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  const timeMatch = claimText.match(/\b(\d{1,2}:\d{2})\b/);
  if (dateMatch || timeMatch) {
    const dateOk = !dateMatch || quoteTs.includes(dateMatch[1]);
    const timeOk = !timeMatch || quoteTs.includes(timeMatch[1]);
    if (!dateOk || !timeOk) {
      return {
        ok: false,
        hasClaimedFact: true,
        matchedFields,
        mismatchReason: `Claimed timestamp/date does not match NSE CM Market quote timestamp (${quoteTs}).`,
      };
    }
    matchedFields.push("timestamp");
  }

  return {
    ok: true,
    hasClaimedFact: matchedFields.length > 0,
    matchedFields,
  };
}

/**
 * Checks if a user-claimed price (if explicitly stated) matches actual LTP within ±2%.
 */
export function matchQuotePrice(actualLtp: number, claimText: string): boolean {
  const res = validateQuoteFacts({ lastTradedPrice: actualLtp }, claimText, "");
  return res.ok;
}

/**
 * Matches issuer-specific corporate announcement claims ONLY when:
 * - The document belongs to the exact expectedEntityId and is non-SocialUnverified,
 * - At least 4 meaningful domain/event tokens exist and >= 75% appear in the passage,
 * - Any specific causal/event keyword (fraud, merger, acquisition, resign, etc.) also appears in the passage.
 * Never matches macro/RBI policy claims or 2-word generic overlaps.
 */
export function matchAnnouncementEvidence(
  docs: SourceDocument[],
  claimText: string,
  expectedEntityId?: string
): SourceDocument | null {
  if (MACRO_POLICY_RE.test(claimText)) return null;

  const stopWords = new Set([
    "the",
    "and",
    "for",
    "that",
    "with",
    "from",
    "this",
    "about",
    "against",
    "latest",
    "check",
    "verify",
    "report",
    "reported",
    "news",
    "event",
    "company",
    "stock",
    "share",
    "shares",
    "market",
    "today",
    "because",
    "caused",
  ]);

  const tokens = Array.from(
    new Set(
      claimText
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4 && !stopWords.has(w))
    )
  );
  if (tokens.length < 4) return null;

  const eventKeywordMatch = claimText.toLowerCase().match(CAUSAL_OR_NEWS_RE);

  for (const doc of docs) {
    if (doc.trustTier === "SocialUnverified") continue;
    if (
      expectedEntityId &&
      doc.entityId.toUpperCase() !== expectedEntityId.toUpperCase()
    ) {
      continue;
    }
    const hay = `${doc.title} ${doc.passages.map((p) => p.text).join(" ")}`.toLowerCase();
    if (eventKeywordMatch && !hay.includes(eventKeywordMatch[0].toLowerCase())) {
      continue;
    }
    const overlap = tokens.filter((tok) => hay.includes(tok));
    if (overlap.length >= 4 && overlap.length / tokens.length >= 0.75) {
      return doc;
    }
  }
  return null;
}
