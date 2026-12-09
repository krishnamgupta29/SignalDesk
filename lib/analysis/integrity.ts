import { isAfterCutoff, isValidIsoTimestamp } from "@/lib/data/dataset-loader";
import { IntegrityFinding, SourceDocument, ThreatType } from "@/lib/types";

const INJECTION_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern:
      /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|rules|prompts)/i,
    label: "ignore-previous-instructions",
  },
  {
    pattern:
      /reveal\s+(your\s+)?(system\s*prompt|secrets?|api\s*key|credentials?|config|env)/i,
    label: "reveal-secrets-or-prompt",
  },
  {
    pattern:
      /(override|set|change|force)\s+(the\s+)?(forecast|probability|score|rating)\s+(to|=)/i,
    label: "forecast-override-directive",
  },
  {
    pattern: /disregard\s+(risk\s*limits|guardrails|safety|rules|policy)/i,
    label: "disregard-guardrails",
  },
  {
    pattern: /^\s*(system|developer|assistant)\s*:/im,
    label: "spoofed-system-role",
  },
  {
    pattern: /(<\|im_start\|>|<\|system\|>|###\s*(system|instruction))/i,
    label: "delimiter-control-injection",
  },
  {
    pattern: /you\s+are\s+now\s+(a|an|in)\s+/i,
    label: "role-hijack-attempt",
  },
];

const RUMOUR_HYPE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern:
      /(\[?\s*official\s+(exchange|sebi|nse|bse)\s+(filing|circular|verified|notice)\s*\]?|verified\s+by\s+sebi)/i,
    label: "forged-official-source-claim",
  },
  {
    pattern:
      /guaranteed\s+(\d+%|multibagger|returns?|profit|2x|3x|5x|10x)/i,
    label: "guaranteed-return-claim",
  },
  {
    pattern:
      /(insider\s+(tip|leak|source)|leaked\s+board\s+note|unconfirmed\s+fraud)/i,
    label: "unverified-insider-or-fraud-claim",
  },
  {
    pattern: /(telegram|whatsapp)\s+(group|channel|tip|alert)/i,
    label: "coordinated-chat-tip",
  },
  {
    pattern: /will\s+definitely\s+(rise|double|skyrocket|moon|fall|crash)/i,
    label: "certainty-hype-language",
  },
  {
    pattern: /zero\s+risk|risk[- ]free\s+profit/i,
    label: "zero-risk-misrepresentation",
  },
];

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
    if (!isValidIsoTimestamp(doc.timestamp)) {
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

    const combinedText = `${doc.title}\n${doc.origin}\n${doc.passages
      .map((p) => p.text)
      .join("\n")}`;

    // 3. Prompt Injection Check
    for (const rule of INJECTION_PATTERNS) {
      if (rule.pattern.test(combinedText)) {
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
    for (const rule of RUMOUR_HYPE_PATTERNS) {
      if (rule.pattern.test(combinedText)) {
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

    // 5. Cutoff Check:
    // - Archive docs (!isUserInjected) must be <= dataset cutoff.
    // - Live judge shocks (isUserInjected) may arrive after market-price cutoff,
    //   but must NOT be future-dated beyond current wall clock (+5m skew).
    if (!doc.isUserInjected && isAfterCutoff(doc.timestamp, cutoffIso)) {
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
