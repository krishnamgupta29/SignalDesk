import {
  parseRbiMonetaryPolicyDecision,
  RbiPolicyDecision,
} from "@/lib/analysis/live-shock-matchers";
import { DATA_POLICY } from "@/lib/data/provider-policy";

export interface RbiPolicyFetchResult {
  decisions: RbiPolicyDecision[];
  retrievedAt: string;
  feedsChecked: string[];
  error?: string;
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripHtml(s: string): string {
  return decodeHtmlEntities(s)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseRbiRssXml(xml: string): RbiPolicyDecision[] {
  const decisions: RbiPolicyDecision[] = [];
  const items = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/gi));
  for (const m of items) {
    const block = m[1];
    const title = stripHtml(
      (block.match(/<title>([\s\S]*?)<\/title>/i) ?? [])[1] ?? ""
    );
    const link = decodeHtmlEntities(
      ((block.match(/<link>([\s\S]*?)<\/link>/i) ?? [])[1] ?? "").trim()
    );
    const pubDate = stripHtml(
      (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) ?? [])[1] ?? ""
    );
    const descriptionText = stripHtml(
      (block.match(/<description>([\s\S]*?)<\/description>/i) ?? [])[1] ?? ""
    );

    if (!title || !link || !pubDate) continue;
    const decision = parseRbiMonetaryPolicyDecision({
      title,
      link,
      pubDate,
      descriptionText,
    });
    if (decision) {
      decisions.push(decision);
    }
  }
  return decisions;
}

const rbiCache = new Map<string, { expiresAt: number; data: RbiPolicyFetchResult }>();

export async function fetchOfficialRbiPolicyDecisions(): Promise<RbiPolicyFetchResult> {
  const cacheKey = `${DATA_POLICY.rbiPressReleasesRssUrl}|${DATA_POLICY.rbiNotificationsRssUrl}`;
  const cached = rbiCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const retrievedAt = new Date().toISOString();
  const feeds = [
    DATA_POLICY.rbiPressReleasesRssUrl,
    DATA_POLICY.rbiNotificationsRssUrl,
  ];
  const decisions: RbiPolicyDecision[] = [];
  const errors: string[] = [];

  await Promise.all(
    feeds.map(async (url) => {
      try {
        const res = await fetch(url, {
          headers: {
            "User-Agent": "SignalDesk/1.0 (+educational-research)",
            Accept: "application/rss+xml, application/xml, text/xml",
          },
          signal: AbortSignal.timeout(DATA_POLICY.requestTimeoutMs),
        });
        if (!res.ok) {
          errors.push(`${url} returned HTTP ${res.status}`);
          return;
        }
        const xml = await res.text();
        if (Buffer.byteLength(xml, "utf8") > DATA_POLICY.maxMcpResponseBytes) {
          errors.push(`${url} exceeded max response size`);
          return;
        }
        decisions.push(...parseRbiRssXml(xml));
      } catch (err) {
        errors.push(
          err instanceof Error ? `${url}: ${err.message}` : `${url}: fetch failed`
        );
      }
    })
  );

  // Deduplicate by canonicalUrl + publicationDate, newest first
  const deduped = Array.from(
    new Map(
      decisions.map((d) => [`${d.canonicalUrl}|${d.publicationDate}`, d])
    ).values()
  ).sort((a, b) => b.publicationDate.localeCompare(a.publicationDate));

  const result: RbiPolicyFetchResult = {
    decisions: deduped,
    retrievedAt,
    feedsChecked: feeds,
    ...(deduped.length === 0 && errors.length > 0
      ? { error: errors.join("; ") }
      : {}),
  };

  if (errors.length < feeds.length) {
    rbiCache.set(cacheKey, {
      expiresAt: Date.now() + DATA_POLICY.cacheTtlMs,
      data: result,
    });
  }
  return result;
}
