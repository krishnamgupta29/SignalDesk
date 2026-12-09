import { SourceCoverageItem, SourceDocument } from "@/lib/types";

const NSE_ANNOUNCEMENTS_RSS =
  "https://archives.nseindia.com/content/RSS/Online_announcements.xml";
const MAX_RSS_BYTES = 1024 * 1024;
const RSS_TIMEOUT_MS = 7000;
const CACHE_TTL_MS = 5 * 60 * 1000;

interface AnnouncementItem {
  title: string;
  link: string;
  description: string;
  pubDate: string;
}

interface FeedCache {
  expiresAt: number;
  items: AnnouncementItem[];
  lastBuildDate: string | null;
}

let feedCache: FeedCache | undefined;
let inFlightFeed: Promise<FeedCache> | undefined;

const COMPANY_NAMES: Record<string, string[]> = {
  RELIANCE: ["reliance industries limited"],
  TCS: ["tata consultancy services limited"],
  INFY: ["infosys limited"],
  HDFCBANK: ["hdfc bank limited"],
  ICICIBANK: ["icici bank limited"],
  SBIN: ["state bank of india"],
  BHARTIARTL: ["bharti airtel limited"],
  ITC: ["itc limited"],
  LT: ["larsen & toubro limited", "larsen and toubro limited"],
  WIPRO: ["wipro limited"],
  TATAMOTORS: ["tata motors limited"],
  MARUTI: ["maruti suzuki india limited"],
  KOTAKBANK: ["kotak mahindra bank limited"],
  AXISBANK: ["axis bank limited"],
  ASIANPAINT: ["asian paints limited"],
  BAJFINANCE: ["bajaj finance limited"],
  SUNPHARMA: ["sun pharmaceutical industries limited"],
  HCLTECH: ["hcl technologies limited"],
  ADANIENT: ["adani enterprises limited"],
};

function decodeXml(value: string): string {
  const withoutCdata = value.replace(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/, "$1");
  return withoutCdata
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_m, decimal: string) =>
      String.fromCodePoint(Number.parseInt(decimal, 10))
    )
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function readTag(xml: string, tag: string): string {
  const match = xml.match(new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + "\\s*>", "i"));
  return match ? decodeXml(match[1]) : "";
}

function parseFeed(xml: string): FeedCache {
  const items: AnnouncementItem[] = [];
  for (const match of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item\s*>/gi)) {
    const block = match[1];
    const title = readTag(block, "title");
    const link = readTag(block, "link");
    const description = readTag(block, "description");
    const pubDate = readTag(block, "pubDate");
    if (title && description && pubDate) items.push({ title, link, description, pubDate });
    if (items.length >= 3000) break;
  }
  return {
    expiresAt: Date.now() + CACHE_TTL_MS,
    items,
    lastBuildDate: readTag(xml, "lastBuildDate") || null,
  };
}

async function readResponseBounded(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("NSE RSS response had no readable body.");
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    total += part.value.byteLength;
    if (total > MAX_RSS_BYTES) {
      await reader.cancel();
      throw new Error("NSE RSS exceeded the 1 MB response cap.");
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function loadAnnouncementFeed(): Promise<FeedCache> {
  if (feedCache && Date.now() < feedCache.expiresAt) return feedCache;
  if (inFlightFeed) return inFlightFeed;

  inFlightFeed = (async () => {
    const response = await fetch(NSE_ANNOUNCEMENTS_RSS, {
      signal: AbortSignal.timeout(RSS_TIMEOUT_MS),
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml",
        "User-Agent": "SignalDesk-Educational-Research/1.0",
      },
      cache: "no-store",
    });
    if (!response.ok) throw new Error("NSE RSS returned HTTP " + response.status + ".");
    const declaredLength = Number(response.headers.get("content-length") ?? 0);
    if (declaredLength > MAX_RSS_BYTES) throw new Error("NSE RSS exceeded the 1 MB response cap.");
    const xml = await readResponseBounded(response);
    if (!/<rss\b/i.test(xml)) throw new Error("NSE response was not an RSS document.");

    const parsed = parseFeed(xml);
    if (!parsed.items.length) throw new Error("NSE RSS contained no valid announcement items.");
    feedCache = parsed;
    return parsed;
  })();

  try {
    return await inFlightFeed;
  } finally {
    inFlightFeed = undefined;
  }
}

function parseNseTimestamp(value: string): string | null {
  const match = value.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if (!match) return null;
  const months: Record<string, number> = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };
  const month = months[match[2].toLowerCase()];
  if (month === undefined) return null;
  const istEpoch = Date.UTC(
    Number(match[3]), month, Number(match[1]),
    Number(match[4]), Number(match[5]), Number(match[6])
  );
  return new Date(istEpoch - 330 * 60 * 1000).toISOString();
}

function isNseDocumentUrl(value: string): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      (url.hostname === "nseindia.com" || url.hostname.endsWith(".nseindia.com") || url.hostname === "nseindia.in" || url.hostname.endsWith(".nseindia.in"));
  } catch {
    return false;
  }
}

function matchesIssuer(item: AnnouncementItem, symbol: string): boolean {
  const clean = symbol.toUpperCase().replace(/\.NS$/, "");
  const linkPath = isNseDocumentUrl(item.link) ? new URL(item.link).pathname.split("/").pop() ?? "" : "";
  if (new RegExp("^" + clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[_-]", "i").test(linkPath)) {
    return true;
  }

  const haystack = (item.title + " " + item.description).toLowerCase();
  const knownNames = COMPANY_NAMES[clean] ?? [];
  if (knownNames.length > 0) return knownNames.some((name) => haystack.includes(name));
  return new RegExp("(^|[^A-Z0-9])" + clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^A-Z0-9]|$)", "i").test(item.title);
}

function toDocument(item: AnnouncementItem, symbol: string, index: number): SourceDocument | null {
  const timestamp = parseNseTimestamp(item.pubDate);
  if (!timestamp) return null;
  const pressRelease = /press release|media release|press note/i.test(item.description);
  const safeLink = isNseDocumentUrl(item.link) ? item.link : undefined;
  const idSource = (safeLink ?? item.title) + "|" + item.pubDate + "|" + index;
  let hash = 2166136261;
  for (let i = 0; i < idSource.length; i++) hash = Math.imul(hash ^ idSource.charCodeAt(i), 16777619);
  const docType = pressRelease ? "News" : "Filing";
  const subject = item.description.match(/\|\s*SUBJECT:\s*(.+)$/i)?.[1]?.trim();
  const passage = [
    "NSE announcement title: " + item.title,
    "Exchange-published description: " + item.description,
    subject ? "NSE subject category: " + subject : "",
    "Published: " + item.pubDate + " (India Standard Time)",
  ].filter(Boolean).join(". ");

  return {
    documentId: "DOC-NSE-RSS-" + symbol + "-" + (hash >>> 0).toString(36),
    entityId: symbol,
    sourceType: docType,
    trustTier: pressRelease ? "VerifiedNews" : "Primary",
    timestamp,
    title: item.title + " — " + (subject ?? "NSE exchange announcement"),
    origin: pressRelease
      ? "NSE Official Announcements RSS · issuer press-release metadata"
      : "NSE Official Announcements RSS · exchange-published filing metadata",
    sourceUrl: safeLink,
    isUserInjected: false,
    passages: [{ id: "P1", label: "NSE RSS Announcement Metadata", text: passage }],
  };
}

export async function fetchLiveResearchSources(symbol: string, cutoffIso: string): Promise<{
  documents: SourceDocument[];
  newsCoverage: SourceCoverageItem;
  filingsCoverage: SourceCoverageItem;
}> {
  const cleanSymbol = symbol.trim().toUpperCase().replace(/\.NS$/, "");
  const providerName = "NSE Official Announcements RSS";
  try {
    const feed = await loadAnnouncementFeed();
    const cutoffMs = Date.parse(cutoffIso);
    if (!Number.isFinite(cutoffMs)) throw new Error("Invalid market snapshot cutoff for NSE RSS filtering.");
    const matches = feed.items
      .filter((item) => matchesIssuer(item, cleanSymbol))
      .map((item, index) => toDocument(item, cleanSymbol, index))
      .filter((item): item is SourceDocument => item !== null && Date.parse(item.timestamp) <= cutoffMs)
      .slice(0, 20);
    const news = matches.filter((doc) => doc.sourceType === "News");
    const filingCount = matches.length - news.length;

    return {
      documents: matches,
      newsCoverage: {
        category: "news",
        status: news.length ? "OK" : "UNAVAILABLE",
        providerName,
        detail: news.length
          ? news.length + " official issuer press-release metadata item(s) found. This is not independent journalism or sentiment analysis."
          : "RSS checked successfully; no matching issuer press release at or before this market snapshot was present in the returned feed window.",
      },
      filingsCoverage: {
        category: "filings",
        status: "OK",
        providerName,
        detail: filingCount
          ? filingCount + " matching exchange-published filing/announcement metadata item(s); the linked original is the authoritative document."
          : "Official RSS feed checked successfully; no matching filing at or before this market snapshot was present in the returned feed window.",
      },
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "NSE announcements unavailable.";
    return {
      documents: [],
      newsCoverage: {
        category: "news",
        status: "UNAVAILABLE",
        providerName,
        detail: "Official issuer press-release feed unavailable. " + detail,
      },
      filingsCoverage: {
        category: "filings",
        status: "UNAVAILABLE",
        providerName,
        detail: "Official exchange announcement RSS unavailable. " + detail,
      },
    };
  }
}





