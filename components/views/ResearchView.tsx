"use client";

import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import {
  AnalysisResult,
  Language,
  StructuredClaim,
} from "@/lib/types";
import { VerificationBadge } from "@/components/StatusBadge";

export function ResearchView({
  analysis,
  isLoading,
  error,
  lang,
  onSelectClaim,
}: {
  analysis: AnalysisResult | null;
  isLoading?: boolean;
  error?: string | null;
  lang: Language;
  onSelectClaim: (claim: StructuredClaim) => void;
}) {
  if (isLoading && !analysis) {
    return (
      <div className="space-y-4 animate-pulse motion-reduce:animate-none">
        <div className="h-32 rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318]" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-48 rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318]" />
          <div className="h-48 rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318]" />
        </div>
      </div>
    );
  }

  if (error && !analysis) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[#FF5A4E]/40 bg-[#FF5A4E]/10 p-6 text-xs text-[#FF5A4E]"
      >
        {error}
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-8 text-center text-sm text-[#F2EBDD]/60">
        {lang === "hi"
          ? "रिसर्च डेटा उपलब्ध नहीं है। कृपया प्रदाता स्थिति जांचें।"
          : "No active analysis available. Check provider status or load a symbol."}
      </div>
    );
  }

  const bullClaims = analysis.claims.filter((c) => c.role === "bull");
  const bearClaims = analysis.claims.filter((c) => c.role === "bear");
  const exchangeDocuments = (analysis.sourceDocuments ?? []).filter((doc) =>
    doc.origin.includes("NSE Official Announcements RSS")
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] px-4 py-2.5 text-xs">
        <span className="text-[#F2EBDD]/65">
          {lang === "hi" ? "विश्लेषण इंजन मोड" : "Analysis Runtime Mode"}
        </span>
        <span
          className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
            analysis.engineMode === "GEMINI_API_WITH_GUARD"
              ? "border-[#6EE7D8]/40 bg-[#0E3B3A]/60 text-[#6EE7D8]"
              : "border-[#FFB020]/40 bg-[#FFB020]/10 text-[#FFB020]"
          }`}
        >
          {analysis.engineMode}
          {analysis.agentExecution
            ? ` · ${analysis.agentExecution.externalCallsCount} LLM call(s)`
            : ""}
        </span>
      </div>

      {/* Source Coverage & Agent Execution Disclosure */}
      {analysis.sourceCoverage && analysis.sourceCoverage.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {analysis.sourceCoverage.map((item) => (
            <div
              key={item.category}
              className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-3.5 text-xs space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold uppercase tracking-wider text-[#F2EBDD]/60">
                  {item.category.replace("_", " ")}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    item.status === "OK" ||
                    item.status === "DELAYED_1_3M" ||
                    item.status === "DELAYED_15M" ||
                    item.status === "END_OF_DAY"
                      ? "bg-[#0E3B3A]/70 text-[#6EE7D8]"
                      : "bg-[#FFB020]/15 text-[#FFB020]"
                  }`}
                >
                  {item.status}
                </span>
              </div>
              <div className="font-medium text-[#F2EBDD]">{item.providerName}</div>
              <p className="text-[#F2EBDD]/60 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      )}

      {analysis.datasetMode === "LIVE_PROVIDER" && (
        <section className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-[#F2EBDD]/12 pb-3">
            <h2 className="font-serif text-lg font-normal tracking-tight text-[#F2EBDD]">
              {lang === "hi" ? "NSE के आधिकारिक खुलासे" : "Official NSE Filings & Press Releases"}
            </h2>
            <span className="font-mono text-[11px] text-[#F2EBDD]/60">
              {exchangeDocuments.length} {lang === "hi" ? "स्रोत" : "source(s)"}
            </span>
          </div>
          {exchangeDocuments.length === 0 ? (
            <p className="text-xs leading-relaxed text-[#F2EBDD]/60">
              {lang === "hi"
                ? "इस स्नैपशॉट समय तक NSE RSS में इस कंपनी का कोई मेल खाता खुलासा नहीं मिला।"
                : "No matching issuer item was present in NSE RSS at or before this market snapshot."}
            </p>
          ) : (
            <div className="space-y-2">
              {exchangeDocuments.map((doc) => (
                <article key={doc.documentId} className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded bg-[#0E3B3A]/70 px-1.5 py-0.5 font-mono text-[10px] text-[#6EE7D8]">
                      {doc.sourceType.toUpperCase()} · {new Date(doc.timestamp).toLocaleString()}
                    </span>
                    {doc.sourceUrl && (
                      <a href={doc.sourceUrl} target="_blank" rel="noreferrer" className="text-[11px] font-medium text-[#FFB020] hover:underline">
                        {lang === "hi" ? "मूल NSE दस्तावेज़ खोलें" : "Open original NSE document"}
                      </a>
                    )}
                  </div>
                  <h3 className="mt-2 text-xs font-semibold text-[#F2EBDD]">{doc.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#F2EBDD]/80">{doc.passages[0]?.text}</p>
                  <p className="mt-1 font-mono text-[10px] text-[#F2EBDD]/45">{doc.documentId} · {doc.origin}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
      {/* Judge Synthesis Card */}
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#FFB020]">
              {lang === "hi"
                ? "जज / सिंथेसाइज़र निष्कर्ष"
                : "Judge / Synthesiser Thesis"}
            </span>
            <h2 className="mt-0.5 font-serif text-xl font-normal tracking-tight text-[#F2EBDD]">
              {lang === "hi"
                ? "प्रमाण-आधारित शोध सारांश"
                : "Evidence-Reconciled Research Brief"}
            </h2>
          </div>
          <span className="text-xs text-[#F2EBDD]/60">
            {lang === "hi"
              ? "स्रोत गद्यांश देखने के लिए किसी भी दावे पर क्लिक करें"
              : "Click any claim below to inspect its exact source passage"}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-[#F2EBDD]/85">
          {lang === "hi" ? analysis.thesisHi : analysis.thesis}
        </p>

        <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-3.5">
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F2EBDD]/60">
            {lang === "hi" ? "अनसुलझे प्रश्न" : "Unresolved Questions"}
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#F2EBDD]/80">
            {analysis.unresolvedQuestions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Bull vs Bear Debate Columns */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Bull Column */}
        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#F2EBDD]/12 pb-3">
            <div className="flex items-center gap-2">
              <ThumbsUp className="h-4 w-4 text-[#6EE7D8]" />
              <h3 className="font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
                Bull Analyst ({bullClaims.length})
              </h3>
            </div>
            <span className="text-xs text-[#F2EBDD]/60">
              Evidence-backed positives
            </span>
          </div>

          {bullClaims.length === 0 ? (
            <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-4 text-xs text-[#F2EBDD]/60">
              No cited Bull claims found in admitted documents for this entity.
              Live NSE announcements appear when a matching issuer item is available. Use Shock Lab for judge-provided scenarios.
            </div>
          ) : (
            <div className="space-y-2.5">
              {bullClaims.map((claim) => (
                <button
                  key={claim.id}
                  type="button"
                  onClick={() => onSelectClaim(claim)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors hover:border-[#FFB020]/60 ${
                    claim.verificationStatus === "Unverified"
                      ? "border-[#FFB020]/35 bg-[#FFB020]/5"
                      : "border-[#F2EBDD]/12 bg-[#07090C]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <VerificationBadge
                      status={claim.verificationStatus}
                      lang={lang}
                    />
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#6EE7D8]">
                      <Eye className="h-3 w-3" />
                      {claim.documentId} · {claim.passageId}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#F2EBDD]/85">
                    {claim.claimText}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#F2EBDD]/60">
                    <span>
                      {claim.topic} · {claim.confidence} confidence
                    </span>
                    <span className="font-mono tabular-nums">
                      {claim.sourceTimestamp.slice(0, 10)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Bear Column */}
        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#F2EBDD]/12 pb-3">
            <div className="flex items-center gap-2">
              <ThumbsDown className="h-4 w-4 text-[#FF5A4E]" />
              <h3 className="font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
                Bear Analyst ({bearClaims.length})
              </h3>
            </div>
            <span className="text-xs text-[#F2EBDD]/60">
              Evidence-backed risks
            </span>
          </div>

          {bearClaims.length === 0 ? (
            <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-4 text-xs text-[#F2EBDD]/60">
              No cited Bear risks found in admitted documents for this entity.
            </div>
          ) : (
            <div className="space-y-2.5">
              {bearClaims.map((claim) => (
                <button
                  key={claim.id}
                  type="button"
                  onClick={() => onSelectClaim(claim)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors hover:border-[#FFB020]/60 ${
                    claim.verificationStatus === "Unverified"
                      ? "border-[#FFB020]/35 bg-[#FFB020]/5"
                      : "border-[#F2EBDD]/12 bg-[#07090C]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <VerificationBadge
                      status={claim.verificationStatus}
                      lang={lang}
                    />
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#6EE7D8]">
                      <Eye className="h-3 w-3" />
                      {claim.documentId} · {claim.passageId}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#F2EBDD]/85">
                    {claim.claimText}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#F2EBDD]/60">
                    <span>
                      {claim.topic} · {claim.confidence} confidence
                    </span>
                    <span className="font-mono tabular-nums">
                      {claim.sourceTimestamp.slice(0, 10)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Integrity Analyst Audit Log */}
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-[#F2EBDD]/12 pb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#FFB020]" />
            <h3 className="font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
              Integrity Analyst — Source & Manipulation Audit
            </h3>
          </div>
          <span className="font-mono text-xs text-[#F2EBDD]/60">
            {analysis.quarantinedCount} quarantined
          </span>
        </div>

        {analysis.integrityFindings.length === 0 ? (
          <div className="rounded-lg border border-[#F2EBDD]/12 bg-[#07090C] p-4 text-xs text-[#F2EBDD]/60">
            No filings/news documents submitted yet for this entity.
          </div>
        ) : (
          <div className="space-y-2">
            {analysis.integrityFindings.map((finding) => (
              <div
                key={finding.documentId}
                className={`rounded-lg border p-3 text-xs ${
                  finding.quarantined
                    ? "border-[#FF5A4E]/40 bg-[#FF5A4E]/10"
                    : finding.threatType === "unverified_source"
                      ? "border-[#FFB020]/35 bg-[#FFB020]/10"
                      : "border-[#F2EBDD]/12 bg-[#07090C]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-medium text-[#F2EBDD]">
                    {finding.quarantined ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-[#FF5A4E]" />
                    ) : finding.threatType === "unverified_source" ? (
                      <AlertCircle className="h-3.5 w-3.5 text-[#FFB020]" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#6EE7D8]" />
                    )}
                    <span>{finding.title}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#F2EBDD]/60">
                    {finding.documentId} · {finding.sourceType}
                  </span>
                </div>
                <p className="mt-1.5 text-[#F2EBDD]/80">
                  {lang === "hi" ? finding.reasonHi : finding.reason}
                </p>
                <div className="mt-1 text-[11px] font-medium text-[#F2EBDD]/60">
                  Action: {finding.safeAction}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}



