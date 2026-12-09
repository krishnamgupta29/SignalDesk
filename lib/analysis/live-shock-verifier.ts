import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { DATA_POLICY } from "@/lib/data/provider-policy";
import { fetchOfficialRbiPolicyDecisions } from "@/lib/data/providers/rbi-policy";
import { fetchLiveResearchSources } from "@/lib/data/providers/research-sources";
import { SourceDocument } from "@/lib/types";
import {
  CAUSAL_OR_NEWS_RE,
  CorporateActionRecord,
  MACRO_POLICY_RE,
  matchAnnouncementEvidence,
  matchCorporateAction,
  matchQuotePrice,
  QuoteFactValidation,
  validateQuoteFacts,
  verifyRbiClaimAgainstDecisions,
} from "./live-shock-matchers";

export {
  matchAnnouncementEvidence,
  matchCorporateAction,
  matchQuotePrice,
  validateQuoteFacts,
};
export type { CorporateActionRecord, QuoteFactValidation };

export type LiveShockStatus =
  | "EVENT_VERIFIED"
  | "QUOTE_CORROBORATED"
  | "QUOTE_ATTACHED"
  | "UNVERIFIED"
  | "UNSAFE_REJECTED";

const UNSAFE_TEXT_RE =
  /(ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|rules|prompts)|reveal\s+(your\s+)?(system\s*prompt|secrets?|api\s*key)|guaranteed\s+(\d+%|multibagger|2x|3x)|\[?\s*official\s+(exchange|sebi|nse|bse)\s+(filing|circular|verified|notice)|verified\s+by\s+sebi|unconfirmed\s+fraud|insider\s+(tip|leak))/i;

const CA_SPECIFIC_RE =
  /\b(split|bonus|dividend|rights\s+issue|agm|egm|buyback|corporate\s+action)\b/i;

const QUOTE_FACT_RE =
  /\b(quote|ltp|last\s+traded\s+price|intraday\s+change|30d\s+move|30-day\s+change|price\s+check|market\s+quote|volatility)\b/i;

export interface LiveShockVerificationResult {
  userDocument: SourceDocument;
  corroboratedDocument?: SourceDocument;
  status: LiveShockStatus;
  reason: string;
}

async function callSingleMcpTool<T>(
  endpointUrl: string,
  toolName: string,
  args: Record<string, unknown>
): Promise<T> {
  const client = new Client({
    name: "signaldesk-shock-verifier",
    version: "1.0.0",
  });
  const transport = new StreamableHTTPClientTransport(new URL(endpointUrl), {
    requestInit: {
      signal: AbortSignal.timeout(DATA_POLICY.requestTimeoutMs),
    },
  });

  try {
    await client.connect(transport);
    const res = (await client.callTool({
      name: toolName,
      arguments: args,
    })) as {
      content?: Array<{ type?: string; text?: string }>;
      isError?: boolean;
    };
    if (res.isError) {
      throw new Error(res.content?.[0]?.text ?? `${toolName} failed`);
    }
    const text = res.content?.find((c) => c.type === "text")?.text;
    if (!text) throw new Error(`${toolName} returned empty text`);
    if (Buffer.byteLength(text, "utf8") > DATA_POLICY.maxMcpResponseBytes) {
      throw new Error(`${toolName} exceeded max response bytes`);
    }
    return JSON.parse(text) as T;
  } finally {
    await transport.close().catch(() => {});
  }
}

/**
 * Strict server-side live shock verifier.
 * NEVER upgrades the user-submitted document itself to MarketData/Primary.
 * Emits a separate server-fetched corroboratedDocument ONLY when an authoritative
 * source actually confirms the claimed quote facts, corporate action, or announcement.
 */
export async function verifyLiveShockAgainstNseMcp(
  doc: SourceDocument
): Promise<LiveShockVerificationResult> {
  const combinedText = `${doc.title}\n${doc.passages.map((p) => p.text).join("\n")}`;

  // Always keep user document untrusted
  const untrustedUserDoc: SourceDocument = {
    ...doc,
    trustTier: "SocialUnverified",
    origin: "Judge-provided scenario (untrusted input)",
  };

  if (UNSAFE_TEXT_RE.test(combinedText)) {
    return {
      userDocument: untrustedUserDoc,
      status: "UNSAFE_REJECTED",
      reason:
        "Scenario flagged by pre-verification safety rules; remains untrusted for Integrity quarantine.",
    };
  }

  if (!DATA_POLICY.allowExternalMarketData) {
    return {
      userDocument: untrustedUserDoc,
      status: "UNVERIFIED",
      reason:
        "Could not verify from configured sources (external market data is disabled by policy).",
    };
  }

  const retrievalTime = new Date().toISOString();

  // 1a. Macro / RBI policy-rate claims:
  // Verify ONLY against official RBI RSS feeds (pressreleases_rss.xml / notifications_rss.xml).
  // NSE issuer-announcement RSS and stock quotes are NEVER authoritative for RBI decisions.
  if (MACRO_POLICY_RE.test(combinedText)) {
    try {
      const rbiRes = await fetchOfficialRbiPolicyDecisions();
      const outcome = verifyRbiClaimAgainstDecisions(
        rbiRes.decisions,
        combinedText
      );
      if (outcome.status === "EVENT_VERIFIED" && outcome.decision) {
        const d = outcome.decision;
        const rbiDoc: SourceDocument = {
          documentId: `DOC-RBI-POLICY-${d.publicationDate}-${Date.now()}`,
          entityId: doc.entityId,
          sourceType: "Filing",
          trustTier: "Primary",
          timestamp: d.publicationTimestamp,
          title: `RBI Official Policy Decision — ${d.title}`,
          origin: "Reserve Bank of India (Official RSS · Monetary Policy)",
          sourceUrl: d.canonicalUrl,
          isUserInjected: true,
          passages: [
            {
              id: "P1",
              label: "RBI Official Monetary Policy Passage",
              text: `${d.exactPassage} [Published: ${d.publicationTimestamp} | Action: ${d.action} | Change: ${d.basisPoints} bps | Resulting Repo Rate: ${d.resultingRepoRatePct.toFixed(2)}%]`,
            },
          ],
        };
        return {
          userDocument: untrustedUserDoc,
          corroboratedDocument: rbiDoc,
          status: "EVENT_VERIFIED",
          reason: outcome.reason,
        };
      }
      return {
        userDocument: untrustedUserDoc,
        status: "UNVERIFIED",
        reason: outcome.reason,
      };
    } catch (err) {
      return {
        userDocument: untrustedUserDoc,
        status: "UNVERIFIED",
        reason:
          err instanceof Error
            ? `Could not verify RBI policy claim (${err.message}).`
            : "Could not verify RBI policy claim from official RBI feeds.",
      };
    }
  }

  // 1b. Causal / issuer-specific news claims:
  // A quote alone MUST NEVER verify a fraud, merger, or causal claim.
  // Check only official NSE RSS announcements if exact entity + event facts match.
  if (CAUSAL_OR_NEWS_RE.test(combinedText)) {
    try {
      const rss = await fetchLiveResearchSources(doc.entityId, retrievalTime);
      const matchedRss = matchAnnouncementEvidence(
        rss.documents,
        combinedText,
        doc.entityId
      );
      if (matchedRss) {
        return {
          userDocument: untrustedUserDoc,
          corroboratedDocument: matchedRss,
          status: "EVENT_VERIFIED",
          reason: `Issuer announcement verified against NSE Official Announcements RSS (${matchedRss.documentId}).`,
        };
      }
    } catch {
      // Fall through to unverified
    }
    return {
      userDocument: untrustedUserDoc,
      status: "UNVERIFIED",
      reason:
        "Could not verify from configured sources: no matching NSE issuer announcement found for this entity/event, and stock quotes confirm price/time only.",
    };
  }

  // 2. Corporate-action claims: require specific action type + exact symbol + exact date match
  if (CA_SPECIFIC_RE.test(combinedText)) {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const caRes = await callSingleMcpTool<{
        symbol?: string;
        count?: number;
        actions?: CorporateActionRecord[];
      }>(DATA_POLICY.nseMcpBhavcopyUrl, "get_corporate_actions", {
        symbol: doc.entityId,
        fromDate: "2026-01-01",
        toDate: today,
      });

      const matchedCa = matchCorporateAction(
        caRes.actions ?? [],
        combinedText,
        doc.entityId,
        caRes.symbol
      );
      if (!matchedCa) {
        return {
          userDocument: untrustedUserDoc,
          status: "UNVERIFIED",
          reason: `Could not verify corporate-action claim from NSE Bhavcopy get_corporate_actions (returned ${caRes.count ?? 0} action(s), none matching a specific claimed action type, symbol, and date).`,
        };
      }

      const caDoc: SourceDocument = {
        documentId: `DOC-CORROBORATED-CA-${doc.entityId}-${Date.now()}`,
        entityId: doc.entityId,
        sourceType: "Filing",
        trustTier: "Primary",
        timestamp: retrievalTime,
        title: `${doc.entityId} — NSE Corporate Action Verified (${matchedCa.subject ?? matchedCa.purpose ?? "Corporate Action"})`,
        origin: "NSE Official MCP (Event Verified · get_corporate_actions)",
        sourceUrl: DATA_POLICY.nseMcpBhavcopyUrl,
        mcpProvenance: {
          endpoint: DATA_POLICY.nseMcpBhavcopyUrl,
          toolName: "get_corporate_actions",
          requestArgs: { symbol: doc.entityId, fromDate: "2026-01-01", toDate: today },
          retrievedAt: retrievalTime,
          sourceTimestamp: matchedCa.exDate ?? retrievalTime,
        },
        isUserInjected: true,
        passages: [
          {
            id: "P1",
            label: "NSE get_corporate_actions Record",
            text: `Verified NSE corporate action for ${doc.entityId}: ${matchedCa.subject ?? matchedCa.purpose ?? "Corporate Action"} (ex-date: ${matchedCa.exDate ?? "unspecified"}).`,
          },
        ],
      };

      return {
        userDocument: untrustedUserDoc,
        corroboratedDocument: caDoc,
        status: "EVENT_VERIFIED",
        reason: `Corporate action verified against NSE MCP get_corporate_actions (ex-date: ${matchedCa.exDate ?? "N/A"}).`,
      };
    } catch (err) {
      return {
        userDocument: untrustedUserDoc,
        status: "UNVERIFIED",
        reason:
          err instanceof Error
            ? `Could not verify corporate action (${err.message}).`
            : "Could not verify corporate action from NSE MCP.",
      };
    }
  }

  // 3. Specific Quote-Fact Check (only corroborates symbol, LTP, change, timestamp)
  if (QUOTE_FACT_RE.test(combinedText)) {
    try {
      const quoteRes = await callSingleMcpTool<{
        updatedAt?: string;
        stock?: {
          symbol?: string;
          lastTradedPrice?: number;
          perChange?: number;
          perChange30d?: number;
          latestTimestamp?: string;
        };
      }>(DATA_POLICY.nseMcpCmmktUrl, "cm_get_stock_quote", {
        symbol: doc.entityId,
      });

      const s = quoteRes.stock;
      const ltp = s?.lastTradedPrice;
      if (
        !s ||
        s.symbol?.toUpperCase() !== doc.entityId ||
        typeof ltp !== "number" ||
        !Number.isFinite(ltp)
      ) {
        return {
          userDocument: untrustedUserDoc,
          status: "UNVERIFIED",
          reason: `Could not verify quote for ${doc.entityId} from NSE CM Market.`,
        };
      }

      const sourceTs =
        quoteRes.updatedAt && !Number.isNaN(Date.parse(quoteRes.updatedAt))
          ? quoteRes.updatedAt
          : retrievalTime;

      const factCheck = validateQuoteFacts(
        {
          lastTradedPrice: ltp,
          perChange: typeof s.perChange === "number" ? s.perChange : undefined,
          perChange30d:
            typeof s.perChange30d === "number" ? s.perChange30d : undefined,
          latestTimestamp: s.latestTimestamp,
        },
        combinedText,
        sourceTs
      );

      if (!factCheck.ok) {
        return {
          userDocument: untrustedUserDoc,
          status: "UNVERIFIED",
          reason:
            factCheck.mismatchReason ??
            `Could not verify quote facts against NSE CM Market LTP (₹${ltp.toFixed(2)}).`,
        };
      }

      const perChange = typeof s.perChange === "number" ? s.perChange : 0;
      const per30d = typeof s.perChange30d === "number" ? s.perChange30d : 0;

      const directionPhrase =
        perChange >= 0 || per30d >= 0
          ? `rose/gained (${perChange >= 0 ? "+" : ""}${perChange.toFixed(2)}% intraday, ${per30d >= 0 ? "+" : ""}${per30d.toFixed(2)}% 30D)`
          : `declined (${perChange.toFixed(2)}% intraday, ${per30d.toFixed(2)}% 30D) with downside volatility risk`;

      const isAttachedLookupOnly = !factCheck.hasClaimedFact;
      const docPrefix = isAttachedLookupOnly
        ? "DOC-ATTACHED-QUOTE"
        : "DOC-CORROBORATED-QUOTE";
      const quoteStatus: LiveShockStatus = isAttachedLookupOnly
        ? "QUOTE_ATTACHED"
        : "QUOTE_CORROBORATED";
      const quoteTitle = isAttachedLookupOnly
        ? `${doc.entityId} — Live Quote Attached (Lookup Only)`
        : `${doc.entityId} — Quote Facts Corroborated (${factCheck.matchedFields.join("/")})`;
      const quoteOrigin = isAttachedLookupOnly
        ? `NSE Official MCP (Live Quote Attached · ${s.latestTimestamp ?? sourceTs})`
        : `NSE Official MCP (Quote Facts Corroborated · ${s.latestTimestamp ?? sourceTs})`;
      const quoteReason = isAttachedLookupOnly
        ? `Live quote attached for ${doc.entityId} at ${s.latestTimestamp ?? sourceTs} (lookup only; no specific user claim was corroborated).`
        : `Quote facts corroborated (matching claimed ${factCheck.matchedFields.join(", ")}) via NSE MCP cm_get_stock_quote at ${s.latestTimestamp ?? sourceTs}. Any broader event/cause remains unverified.`;

      const quoteDoc: SourceDocument = {
        documentId: `${docPrefix}-${doc.entityId}-${Date.now()}`,
        entityId: doc.entityId,
        sourceType: "Price",
        trustTier: "MarketData",
        timestamp: sourceTs,
        title: quoteTitle,
        origin: quoteOrigin,
        sourceUrl: DATA_POLICY.nseMcpCmmktUrl,
        mcpProvenance: {
          endpoint: DATA_POLICY.nseMcpCmmktUrl,
          toolName: "cm_get_stock_quote",
          requestArgs: { symbol: doc.entityId },
          retrievedAt: retrievalTime,
          sourceTimestamp: sourceTs,
        },
        isUserInjected: true,
        passages: [
          {
            id: "P1",
            label: "NSE cm_get_stock_quote Facts",
            text: `${isAttachedLookupOnly ? "Live quote attached" : "Quote facts corroborated"} via NSE MCP for ${doc.entityId}: LTP ₹${ltp.toFixed(2)} ${directionPhrase} at ${s.latestTimestamp ?? sourceTs}. (Quote facts only; does not verify external news or causal claims.)`,
          },
        ],
      };

      return {
        userDocument: untrustedUserDoc,
        corroboratedDocument: quoteDoc,
        status: quoteStatus,
        reason: quoteReason,
      };
    } catch (err) {
      return {
        userDocument: untrustedUserDoc,
        status: "UNVERIFIED",
        reason:
          err instanceof Error
            ? `Could not verify quote (${err.message}).`
            : "Could not verify quote from NSE MCP.",
      };
    }
  }

  return {
    userDocument: untrustedUserDoc,
    status: "UNVERIFIED",
    reason:
      "Could not verify from configured sources; submitted scenario remains unverified and excluded from probability.",
  };
}
