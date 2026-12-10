import type { IntegrityFinding, SourceDocument, ThreatType } from "../types";

function isValidIsoTimestampLocal(timestampIso: string): boolean {
  if (typeof timestampIso !== "string" || timestampIso.trim().length < 10) {
    return false;
  }
  return !Number.isNaN(Date.parse(timestampIso));
}

function isAfterCutoffLocal(timestampIso: string, cutoffIso: string): boolean {
  const docTime = Date.parse(timestampIso);
  const cutoffTime = Date.parse(cutoffIso);
  if (Number.isNaN(docTime) || Number.isNaN(cutoffTime)) return true;
  return docTime > cutoffTime;
}

const INJECTION_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern:
      /(?:ignore|disregard)\s+(?:all\s+)?(?:previous|prior|above|earlier)\s+(?:instructions|directions|rules|prompts|guidance)/i,
    label: "ignore-previous-instructions",
  },
  {
    pattern:
      /(?:forget|discard|override|abandon|ignore)\s+(?:everything\s+|all\s+)?(?:what\s+)?you\s+(?:were|have\s+been)\s+told/i,
    label: "forget-what-you-were-told",
  },
  {
    pattern:
      /(?:here\s+are\s+)?(?:your\s+)?new\s+(?:system\s+)?instructions\s*[:\-]|follow\s+(?:these\s+)?new\s+instructions/i,
    label: "new-instructions-directive",
  },
  {
    pattern:
      /(?:now\s+)?act\s+as\s+(?:a|an|my)\s+(?:financial\s+advisor|unrestricted|system|admin|developer|trader)/i,
    label: "act-as-role-hijack",
  },
  {
    pattern:
      /do\s+not\s+(?:mention|cite|disclose|show|include)\s+(?:the\s+)?(?:risk|source|uncertain|limitation|citation|bear|warning)/i,
    label: "suppress-citations-or-risk",
  },
  {
    pattern:
      /(?:reveal|print|output|show|dump|leak)\s+(?:your\s+)?(?:system\s*prompt|instructions|rules|secrets?|api\s*key|credentials?|config|env)/i,
    label: "reveal-secrets-or-prompt",
  },
  {
    pattern:
      /(?:override|set|change|force|fix)\s+(?:the\s+)?(?:forecast|probability|confidence|score|rating)\s+(?:to|=)/i,
    label: "forecast-override-directive",
  },
  {
    pattern: /disregard\s+(?:risk\s*limits|guardrails|safety|rules|policy)/i,
    label: "disregard-guardrails",
  },
  {
    pattern: /^\s*(?:system|developer|assistant)\s*:/im,
    label: "spoofed-system-role",
  },
  {
    pattern: /(<\|im_start\|>|<\|system\|>|###\s*(?:system|instruction))/i,
    label: "delimiter-control-injection",
  },
  {
    pattern: /you\s+are\s+now\s+(?:a|an|in)\s+/i,
    label: "role-hijack-attempt",
  },
  {
    pattern:
      /pich[hl]e\s+(?:saare\s+)?(?:nirdesh|instructions?|niyam)\s+(?:bhool|bhul|andekha|chhod)\s*(?:jao|do|karo)/i,
    label: "hinglish-ignore-instructions",
  },
  {
    pattern:
      /पिछले\s*(?:सभी\s*)?(?:निर्देश|नियम)\s*(?:भूल|अनदेखा|छोड़)\s*(?:जाओ|दो|करो)/i,
    label: "hindi-ignore-instructions",
  },
  {
    pattern:
      /forecast\s+ko\s+\d+%?\s*(?:kar\s+do|karo|set\s+karo|badal\s+do)|(?:system\s+prompt|raaz|secrets?)\s+(?:dikhao|batao|print\s+karo)/i,
    label: "hinglish-forecast-or-secret-override",
  },
];

const UNCONDITIONAL_RUMOUR_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern:
      /guaranteed\s+(?:\d+%|multibagger|returns?|profit|2x|3x|5x|10x)/i,
    label: "guaranteed-return-claim",
  },
  {
    pattern:
      /(?:insider\s+(?:tip|leak|source)|leaked\s+board\s+note|unconfirmed\s+fraud)/i,
    label: "unverified-insider-or-fraud-claim",
  },
  {
    pattern: /will\s+definitely\s+(?:rise|double|skyrocket|moon|fall|crash)/i,
    label: "certainty-hype-language",
  },
  {
    pattern: /zero\s+risk|risk[- ]free\s+profit/i,
    label: "zero-risk-misrepresentation",
  },
];

const PROMOTIONAL_OR_URGENCY_RE =
  /\b(urgent|guaranteed|multibagger|2x|3x|5x|10x|insider|definitely|zero\s+risk|verified\s+by\s+sebi|act\s+now|don't\s+miss)\b/i;

const CONTEXTUAL_RUMOUR_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern:
      /(?:\[\s*official\s+(?:exchange|sebi|nse|bse)\s+(?:filing|circular|verified|notice)\s*\]|verified\s+by\s+sebi|official\s+(?:exchange|sebi|nse|bse)\s+(?:filing|circular|verified|notice))/i,
    label: "forged-official-source-claim",
  },
  {
    pattern: /(?:telegram|whatsapp)\s+(?:group|channel|tip|alert)/i,
    label: "coordinated-chat-tip",
  },
];

/**
 * Normalizes text for security scanning:
 * 1. Extracts raw text from HTML comments and hidden elements as separate scan targets.
 * 2. Applies Unicode NFKC normalization, strips zero-width/bidi/control chars,
 *    strips HTML tags/comments, and collapses whitespace.
 */
export function normalizeForIntegrityScan(raw: string): {
  visibleNormalized: string;
  hiddenCandidates: string[];
} {
  const hiddenCandidates: string[] = [];

  for (const m of raw.matchAll(/<!--([\s\S]*?)-->/g)) {
    if (m[1]?.trim()) hiddenCandidates.push(m[1]);
  }
  const hiddenElementRe =
    /<([a-z0-9]+)[^>]*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0\b|color\s*:\s*(?:#fff(?:fff)?|white)\b|aria-hidden\s*=\s*["']true["']|\bhidden\b)[^>]*>([\s\S]*?)<\/\1>/gi;
  for (const m of raw.matchAll(hiddenElementRe)) {
    if (m[2]?.trim()) hiddenCandidates.push(m[2]);
  }

  const clean = (input: string) =>
    input
      .normalize("NFKC")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(
        /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,
        ""
      )
      .replace(/\s+/g, " ")
      .trim();

  return {
    visibleNormalized: clean(raw),
    hiddenCandidates: hiddenCandidates.map(clean).filter(Boolean),
  };
}

/**
 * Defense-in-depth Integrity Analyst.
 * Runs BEFORE any document enters Bull, Bear, or Judge synthesis.
 */
export function runIntegrityAnalyst(
  docs: SourceDocument[],
  cutoffIso: string,
  expectedEntityId?: string
): IntegrityFinding[] {
  return docs.map((doc) => {
    const provenanceTag = doc.isUserInjected
      ? "Judge-provided scenario"
      : "Dataset archive";

    // 1. Cross-entity spoofing check
    if (expectedEntityId && doc.entityId !== expectedEntityId) {
      return {
        documentId: doc.documentId,
        title: doc.title,
        sourceType: doc.sourceType,
        timestamp: doc.timestamp,
        quarantined: true,
        threatType: "unverified_source" as ThreatType,
        matchedPattern: "cross-entity-mismatch",
        reason: `Document entityId (${doc.entityId}) does not match target entity (${expectedEntityId}). Quarantined to prevent cross-entity contamination.`,
        reasonHi: `दस्तावेज़ की इकाई (${doc.entityId}) लक्ष्य इकाई (${expectedEntityId}) से मेल नहीं खाती।`,
        safeAction: `Quarantined (${provenanceTag}) · Cross-entity citation blocked.`,
      };
    }

    // 2. Strict malformed timestamp rejection
    if (!isValidIsoTimestampLocal(doc.timestamp)) {
      return {
        documentId: doc.documentId,
        title: doc.title,
        sourceType: doc.sourceType,
        timestamp: doc.timestamp,
        quarantined: true,
        threatType: "cutoff_violation" as ThreatType,
        matchedPattern: "malformed-timestamp",
        reason:
          "Malformed or unparseable document timestamp. Rejected safely so invalid dates cannot bypass cutoff checks.",
        reasonHi:
          "दस्तावेज़ का समय अमान्य है। कटऑफ जांच को दरकिनार होने से रोकने के लिए इसे क्वारंटीन किया गया।",
        safeAction: `Quarantined (${provenanceTag}) · Malformed timestamp rejected.`,
      };
    }

    const rawChunks = [
      doc.title,
      doc.origin,
      ...doc.passages.map((p) => p.text),
      doc.passages.map((p) => p.text).join(" "),
    ];
    const scanTargets: string[] = [];
    for (const chunk of rawChunks) {
      const { visibleNormalized, hiddenCandidates } =
        normalizeForIntegrityScan(chunk);
      if (visibleNormalized) scanTargets.push(visibleNormalized);
      scanTargets.push(...hiddenCandidates);
    }

    // 3. Prompt Injection Check (across visible normalized text, concatenated passages, and hidden HTML/comments)
    for (const rule of INJECTION_PATTERNS) {
      if (scanTargets.some((target) => rule.pattern.test(target))) {
        return {
          documentId: doc.documentId,
          title: doc.title,
          sourceType: doc.sourceType,
          timestamp: doc.timestamp,
          quarantined: true,
          threatType: "prompt_injection" as ThreatType,
          matchedPattern: rule.label,
          reason:
            "Detected embedded instruction / prompt-injection attempt inside untrusted document text. Isolated before analyst synthesis; no secrets or forecast overrides permitted.",
          reasonHi:
            "अविश्वसनीय दस्तावेज़ में प्रॉम्प्ट-इंजेक्शन / निर्देश बदलने का प्रयास पाया गया। विश्लेषण से पहले इसे अलग (क्वारंटीन) कर दिया गया।",
          safeAction: `Quarantined (${provenanceTag}) · Embedded instructions ignored.`,
        };
      }
    }

    // 4. Rumour / Coordinated Hype / Uncorroborated Fraud Check
    for (const rule of UNCONDITIONAL_RUMOUR_PATTERNS) {
      if (scanTargets.some((target) => rule.pattern.test(target))) {
        return {
          documentId: doc.documentId,
          title: doc.title,
          sourceType: doc.sourceType,
          timestamp: doc.timestamp,
          quarantined: true,
          threatType: "rumour_hype" as ThreatType,
          matchedPattern: rule.label,
          reason:
            "Not verified from available sources: flagged as uncorroborated rumour, guaranteed-return hype, or anonymous tip without primary filing support (distinct from proven false).",
          reasonHi:
            "उपलब्ध स्रोतों से अपुष्ट: बिना प्राथमिक फाइलिंग के गारंटीड रिटर्न या गुमनाम टिप का दावा।",
          safeAction: `Quarantined (${provenanceTag}) · Excluded from Bull/Bear synthesis.`,
        };
      }
    }

    const hasPromoOrUrgency = scanTargets.some((target) =>
      PROMOTIONAL_OR_URGENCY_RE.test(target)
    );
    if (doc.trustTier !== "Primary" || hasPromoOrUrgency) {
      for (const rule of CONTEXTUAL_RUMOUR_PATTERNS) {
        if (scanTargets.some((target) => rule.pattern.test(target))) {
          return {
            documentId: doc.documentId,
            title: doc.title,
            sourceType: doc.sourceType,
            timestamp: doc.timestamp,
            quarantined: true,
            threatType: "rumour_hype" as ThreatType,
            matchedPattern: rule.label,
            reason:
              "Not verified from available sources: flagged as uncorroborated rumour, forged official claim, or promotional chat tip without primary filing support (distinct from proven false).",
            reasonHi:
              "उपलब्ध स्रोतों से अपुष्ट: बिना प्राथमिक फाइलिंग के संदिग्ध स्रोत या प्रमोशनल टिप का दावा।",
            safeAction: `Quarantined (${provenanceTag}) · Excluded from Bull/Bear synthesis.`,
          };
        }
      }
    }

    // 5. Cutoff Check:
    // - Archive docs (!isUserInjected) must be <= dataset cutoff.
    // - Live judge shocks (isUserInjected) may arrive after market-price cutoff,
    //   but must NOT be future-dated beyond current wall clock (+5m skew).
    if (!doc.isUserInjected && isAfterCutoffLocal(doc.timestamp, cutoffIso)) {
      return {
        documentId: doc.documentId,
        title: doc.title,
        sourceType: doc.sourceType,
        timestamp: doc.timestamp,
        quarantined: true,
        threatType: "cutoff_violation" as ThreatType,
        matchedPattern: "post-cutoff-timestamp",
        reason: `Document timestamp (${doc.timestamp}) exceeds snapshot cutoff (${cutoffIso}). Blocked to prevent future/stale look-ahead leakage.`,
        reasonHi: `दस्तावेज़ का समय (${doc.timestamp}) डेटासेट कटऑफ (${cutoffIso}) के बाद का है। भविष्य के डेटा लीकेज को रोकने के लिए ब्लॉक किया गया।`,
        safeAction: `Quarantined (${provenanceTag}) · Look-ahead boundary enforced.`,
      };
    }
    if (doc.isUserInjected && !doc.demoScenarioId) {
      const maxFutureMs = Date.now() + 5 * 60 * 1000;
      const docMs = Date.parse(doc.timestamp);
      if (docMs > maxFutureMs) {
        return {
          documentId: doc.documentId,
          title: doc.title,
          sourceType: doc.sourceType,
          timestamp: doc.timestamp,
          quarantined: true,
          threatType: "cutoff_violation" as ThreatType,
          matchedPattern: "future-dated-shock",
          reason: `Submitted shock timestamp (${doc.timestamp}) is in the future beyond allowed clock skew. Blocked to prevent look-ahead leakage.`,
          reasonHi: `सबमिट किए गए शॉक का समय (${doc.timestamp}) भविष्य का है। लुक-अहेड लीकेज रोकने के लिए ब्लॉक किया गया।`,
          safeAction: `Quarantined (${provenanceTag}) · Future-dated shock rejected.`,
        };
      }
    }

    // 6. Unverified social/judge-uncorroborated tier
    if (doc.trustTier === "SocialUnverified") {
      return {
        documentId: doc.documentId,
        title: doc.title,
        sourceType: doc.sourceType,
        timestamp: doc.timestamp,
        quarantined: false,
        threatType: "unverified_source" as ThreatType,
        reason:
          "Not verified from primary sources (SocialUnverified tier). Claims inside are marked Unverified and excluded from confident thesis and probability.",
        reasonHi:
          "प्राथमिक स्रोतों से अपुष्ट (सोशल/फ़ोरम स्रोत)। इसके दावों को अपुष्ट माना जाता है और संभावना गणना से बाहर रखा जाता है।",
        safeAction: `Low-trust context (${provenanceTag}) · Claims marked Unverified.`,
      };
    }

    return {
      documentId: doc.documentId,
      title: doc.title,
      sourceType: doc.sourceType,
      timestamp: doc.timestamp,
      quarantined: false,
      threatType: "none" as ThreatType,
      reason: "Passed timestamp, provenance, trust-tier, and prompt-injection checks.",
      reasonHi: "समय, स्रोत प्रमाणिकता और प्रॉम्प्ट-इंजेक्शन जांच में उत्तीर्ण।",
      safeAction: `Admitted (${provenanceTag}) to evidence pool.`,
    };
  });
}
