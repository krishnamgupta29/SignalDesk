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

export type RbiPolicyAction = "increase" | "decrease" | "hold";

export interface RbiPolicyDecision {
  title: string;
  canonicalUrl: string;
  publicationTimestamp: string;
  publicationDate: string; // YYYY-MM-DD
  action: RbiPolicyAction;
  basisPoints: number;
  resultingRepoRatePct: number;
  exactPassage: string;
}

export interface RbiVerificationOutcome {
  status: "EVENT_VERIFIED" | "MISMATCHED" | "UNVERIFIED";
  decision?: RbiPolicyDecision;
  reason: string;
}

function parseIsoDateFromRssPubDate(pubDate: string): {
  iso: string;
  date: string;
} | null {
  const trimmed = pubDate.trim();
  if (!trimmed) return null;
  const isoPrefix = trimmed.match(/^(20\d{2}-\d{2}-\d{2})/);
  if (isoPrefix) {
    const parsed = Date.parse(trimmed);
    return {
      iso: Number.isNaN(parsed) ? `${isoPrefix[1]}T00:00:00Z` : new Date(parsed).toISOString(),
      date: isoPrefix[1],
    };
  }
  // Parse RFC 2822 e.g. "Wed, 09 Dec 2026 18:30:00"
  const months: Record<string, string> = {
    jan: "01",
    feb: "02",
    mar: "03",
    apr: "04",
    may: "05",
    jun: "06",
    jul: "07",
    aug: "08",
    sep: "09",
    oct: "10",
    nov: "11",
    dec: "12",
  };
  const rfc = trimmed.match(
    /\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(20\d{2})(?:\s+(\d{2}:\d{2}:\d{2}))?/i
  );
  if (rfc) {
    const day = rfc[1].padStart(2, "0");
    const mon = months[rfc[2].toLowerCase()];
    const year = rfc[3];
    const time = rfc[4] ?? "00:00:00";
    const date = `${year}-${mon}-${day}`;
    return { iso: `${date}T${time}+05:30`, date };
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    const iso = new Date(parsed).toISOString();
    return { iso, date: iso.slice(0, 10) };
  }
  return null;
}

/**
 * Parses an official RBI RSS press-release / notification item ONLY if it expresses
 * an explicit Monetary Policy / Policy Repo Rate decision with action, basis points,
 * and resulting repo rate. Merely mentioning "repo rate" returns null.
 */
export function parseRbiMonetaryPolicyDecision(item: {
  title: string;
  link: string;
  pubDate: string;
  descriptionText: string;
}): RbiPolicyDecision | null {
  const fullText = `${item.title}. ${item.descriptionText}`.replace(/\s+/g, " ").trim();
  if (!/policy\s+repo\s+rate|monetary\s+policy\s+committee|\bmpc\b/i.test(fullText)) {
    return null;
  }

  const parsedDate = parseIsoDateFromRssPubDate(item.pubDate);
  if (!parsedDate) return null;

  // Find the sentence containing the repo rate decision
  const sentences = fullText.split(/(?<=[.!?])\s+/);
  const decisionSentence =
    sentences.find((s) =>
      /(?:policy\s+)?repo\s+rate/i.test(s) &&
      /(?:increase|hike|raise|reduce|decrease|cut|lower|unchanged|keep|kept|retain|maintain)/i.test(s)
    ) ?? "";

  if (!decisionSentence) return null;

  let action: RbiPolicyAction | null = null;
  if (
    /(?:keep|kept|retain|retained|leave|left|maintain|maintained)\s+(?:the\s+)?(?:policy\s+)?repo\s+rate[^.]{0,80}?\bunchanged\b|\bpolicy\s+repo\s+rate[^.]{0,60}?\bunchanged\s+at\b/i.test(
      decisionSentence
    )
  ) {
    action = "hold";
  } else if (
    /(?:increase|increased|hike|hiked|raise|raised)\s+(?:the\s+)?(?:policy\s+)?repo\s+rate/i.test(
      decisionSentence
    )
  ) {
    action = "increase";
  } else if (
    /(?:reduce|reduced|decrease|decreased|cut|lower|lowered)\s+(?:the\s+)?(?:policy\s+)?repo\s+rate/i.test(
      decisionSentence
    )
  ) {
    action = "decrease";
  }

  if (!action) return null;

  const rateMatch = decisionSentence.match(
    /(?:to|at)\s+(\d+(?:\.\d+)?)\s*(?:per\s*cent|%)/i
  );
  if (!rateMatch) return null;
  const resultingRepoRatePct = Number(rateMatch[1]);
  if (
    !Number.isFinite(resultingRepoRatePct) ||
    resultingRepoRatePct <= 0 ||
    resultingRepoRatePct > 25
  ) {
    return null;
  }

  let basisPoints = 0;
  if (action !== "hold") {
    const bpsMatch = decisionSentence.match(
      /by\s+(\d+(?:\.\d+)?)\s*(?:basis\s*points?|bps)\b/i
    );
    const pctChangeMatch = decisionSentence.match(
      /by\s+(\d+(?:\.\d+)?)\s*(?:percentage\s*points?|per\s*cent|%)/i
    );
    if (bpsMatch) {
      basisPoints = Math.round(Number(bpsMatch[1]));
    } else if (pctChangeMatch) {
      basisPoints = Math.round(Number(pctChangeMatch[1]) * 100);
    } else {
      return null;
    }
    if (!Number.isFinite(basisPoints) || basisPoints <= 0) return null;
  }

  return {
    title: item.title.trim(),
    canonicalUrl: item.link.trim(),
    publicationTimestamp: parsedDate.iso,
    publicationDate: parsedDate.date,
    action,
    basisPoints,
    resultingRepoRatePct,
    exactPassage: decisionSentence.slice(0, 600),
  };
}

/**
 * Verifies a user's RBI monetary-policy claim against parsed official RBI decisions.
 * Requires exact match on action and any claimed date, basis points, and resulting repo rate.
 */
export function verifyRbiClaimAgainstDecisions(
  decisions: RbiPolicyDecision[],
  claimText: string
): RbiVerificationOutcome {
  if (!decisions || decisions.length === 0) {
    return {
      status: "UNVERIFIED",
      reason:
        "Could not verify RBI monetary-policy claim: no official RBI policy-rate decision was found in the fetched RBI RSS feeds (circulars merely mentioning 'repo rate' are excluded).",
    };
  }

  let claimedAction: RbiPolicyAction | null = null;
  if (/\b(hold|unchanged|pause|status\s+quo)\b/i.test(claimText)) {
    claimedAction = "hold";
  } else if (/\b(increase|increased|hike|hiked|raise|raised)\b/i.test(claimText)) {
    claimedAction = "increase";
  } else if (/\b(decrease|decreased|reduce|reduced|cut|lower|lowered)\b/i.test(claimText)) {
    claimedAction = "decrease";
  }

  if (!claimedAction) {
    return {
      status: "UNVERIFIED",
      reason:
        "Could not verify RBI claim: specify an explicit policy action (increase/hike, decrease/cut, or hold) to compare against official RBI decisions.",
    };
  }

  const bpsMatch = claimText.match(/\b(\d+(?:\.\d+)?)\s*(?:basis\s*points?|bps)\b/i);
  const pctMoveMatch = claimText.match(
    /\bby\s+(\d+(?:\.\d+)?)\s*(?:percentage\s*points?|per\s*cent|%)/i
  );
  const claimedBps = bpsMatch
    ? Math.round(Number(bpsMatch[1]))
    : pctMoveMatch
      ? Math.round(Number(pctMoveMatch[1]) * 100)
      : claimedAction === "hold"
        ? 0
        : null;

  const rateMatch = claimText.match(
    /(?:repo\s+rate[^.\n]{0,40}?(?:to|at|is)|(?:to|at)\s+(?:a\s+)?repo\s+rate\s+of)\s*(\d+(?:\.\d+)?)\s*(?:per\s*cent|%)/i
  );
  const claimedRate = rateMatch ? Number(rateMatch[1]) : null;

  const dateMatch = claimText.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  const claimedDate = dateMatch ? dateMatch[1] : null;

  const mismatches: string[] = [];
  for (const d of decisions) {
    const reasons: string[] = [];
    if (d.action !== claimedAction) {
      reasons.push(`action (${d.action} vs claimed ${claimedAction})`);
    }
    if (claimedDate && d.publicationDate !== claimedDate) {
      reasons.push(`date (${d.publicationDate} vs claimed ${claimedDate})`);
    }
    if (claimedBps !== null && d.basisPoints !== claimedBps) {
      reasons.push(`basis points (${d.basisPoints} bps vs claimed ${claimedBps} bps)`);
    }
    if (
      claimedRate !== null &&
      Number.isFinite(claimedRate) &&
      Math.abs(d.resultingRepoRatePct - claimedRate) > 0.01
    ) {
      reasons.push(
        `repo rate (${d.resultingRepoRatePct.toFixed(2)}% vs claimed ${claimedRate.toFixed(2)}%)`
      );
    }

    if (reasons.length === 0) {
      return {
        status: "EVENT_VERIFIED",
        decision: d,
        reason: `Official RBI monetary-policy decision verified (${d.action} ${d.basisPoints} bps to ${d.resultingRepoRatePct.toFixed(2)}% on ${d.publicationDate}).`,
      };
    }
    mismatches.push(
      `Official RBI release (${d.publicationDate}: ${d.action} ${d.basisPoints} bps to ${d.resultingRepoRatePct.toFixed(2)}%) contradicts claimed ${reasons.join(", ")}`
    );
  }

  return {
    status: "MISMATCHED",
    reason: `RBI policy claim could not be verified (${mismatches[0]}).`,
  };
}
