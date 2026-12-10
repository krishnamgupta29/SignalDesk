"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, FileText, XCircle } from "lucide-react";
import {
  AnalysisResult,
  Language,
  SourceCoverageItem,
  StructuredClaim,
} from "@/lib/types";
import { t, toPlainLabel } from "@/lib/i18n";

const DOT_COLOR: Record<string, string> = {
  High: "#6EE7D8",
  Moderate: "#FFB020",
  Low: "#FF5A4E",
};

function shortDate(iso: string, lang: Language): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
  });
}

function sourceChipLabel(claim: StructuredClaim, lang: Language): string {
  const origin = claim.documentOrigin ?? claim.documentTitle ?? claim.topic;
  const date = shortDate(claim.sourceTimestamp, lang);
  return date ? `${origin} · ${date}` : origin;
}

function ClaimCard({
  claim,
  lang,
  onSelectClaim,
}: {
  claim: StructuredClaim;
  lang: Language;
  onSelectClaim: (claim: StructuredClaim) => void;
}) {
  return (
    <article className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-4 space-y-3 sd-card-hover sd-fade-up">
      <p className="text-base text-[#F2EBDD]/90">
        {lang === "hi" && claim.claimTextHi ? claim.claimTextHi : claim.claimText}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(242,235,221,0.16)] bg-[#07090C] px-2.5 py-0.5 text-xs text-[#FFB020]"
          title={`${claim.confidence} confidence`}
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full"
            style={{ background: DOT_COLOR[claim.confidence] ?? "#FFB020" }}
          />
          {sourceChipLabel(claim, lang)}
        </span>
        <button
          type="button"
          onClick={() => onSelectClaim(claim)}
          className="text-sm font-medium text-[#6EE7D8] hover:underline focus:outline-none focus:ring-2 focus:ring-[#6EE7D8] rounded"
        >
          {t(lang).viewSource}
        </button>
      </div>
    </article>
  );
}

export function EvidenceView({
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
  const copy = t(lang);
  const [checkedOpen, setCheckedOpen] = useState(false);
  const [filingsOpen, setFilingsOpen] = useState(false);

  const bullClaims = useMemo(
    () =>
      (analysis?.claims ?? []).filter(
        (c) => c.role === "bull" && c.verificationStatus === "Verified"
      ),
    [analysis]
  );
  const bearClaims = useMemo(
    () =>
      (analysis?.claims ?? []).filter(
        (c) => c.role === "bear" && c.verificationStatus === "Verified"
      ),
    [analysis]
  );

  const exchangeDocuments = useMemo(
    () =>
      (analysis?.sourceDocuments ?? []).filter((doc) =>
        doc.origin.includes("NSE Official Announcements RSS")
      ),
    [analysis]
  );

  const availableSources = (analysis?.sourceCoverage ?? []).filter(
    (s: SourceCoverageItem) =>
      s.status !== "UNAVAILABLE" && s.status !== "NOT_CONFIGURED"
  );
  const unavailableSources = (analysis?.sourceCoverage ?? []).filter(
    (s: SourceCoverageItem) =>
      s.status === "UNAVAILABLE" || s.status === "NOT_CONFIGURED"
  );
  const blockedFindings = (analysis?.integrityFindings ?? []).filter(
    (f) => f.quarantined
  );

  if (isLoading && !analysis) {
    return (
      <div className="space-y-4 animate-pulse motion-reduce:animate-none">
        <div className="h-24 rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318]" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-48 rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318]" />
          <div className="h-48 rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318]" />
        </div>
      </div>
    );
  }

  if (error && !analysis) {
    return (
      <div
        role="alert"
        className="rounded-[14px] border border-[#FF5A4E]/40 bg-[#FF5A4E]/10 p-5 text-sm text-[#F2EBDD]"
      >
        {error}
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318] p-8 text-center text-[#F2EBDD]/60">
        {lang === "hi"
          ? "प्रमाण लोड होने तक प्रतीक्षा करें।"
          : "Evidence appears once the analysis loads."}
      </div>
    );
  }

  return (
    <div className="space-y-6 text-base leading-relaxed">
      <p className="text-[#F2EBDD]/80">
        {lang === "hi" ? analysis.thesisHi : analysis.thesis}
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold tracking-tight text-[#6EE7D8] sd-fade-up">
            {copy.evidenceForTitle} ({bullClaims.length})
          </h2>
          {bullClaims.length === 0 ? (
            <p className="text-sm text-[#F2EBDD]/55">{copy.emptySide}</p>
          ) : (
            <div className="space-y-3">
              {bullClaims.map((claim) => (
                <ClaimCard
                  key={claim.id}
                  claim={claim}
                  lang={lang}
                  onSelectClaim={onSelectClaim}
                />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold tracking-tight text-[#FF5A4E] sd-fade-up">
            {copy.evidenceAgainstTitle} ({bearClaims.length})
          </h2>
          {bearClaims.length === 0 ? (
            <p className="text-sm text-[#F2EBDD]/55">{copy.emptySide}</p>
          ) : (
            <div className="space-y-3">
              {bearClaims.map((claim) => (
                <ClaimCard
                  key={claim.id}
                  claim={claim}
                  lang={lang}
                  onSelectClaim={onSelectClaim}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {exchangeDocuments.length > 0 && (
        <section className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318]">
          <button
            type="button"
            aria-expanded={filingsOpen}
            onClick={() => setFilingsOpen((o) => !o)}
            className="flex w-full items-center justify-between px-5 py-4 text-left font-serif text-lg font-normal tracking-normal text-[#F2EBDD]"
          >
            <span className="inline-flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#FFB020]" aria-hidden="true" />
              {copy.filingsTitle} ({exchangeDocuments.length})
            </span>
            {filingsOpen ? (
              <ChevronUp className="h-4 w-4 text-[#F2EBDD]/65" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#F2EBDD]/65" aria-hidden="true" />
            )}
          </button>
          {filingsOpen && (
            <ul className="space-y-2 border-t border-[rgba(242,235,221,0.12)] px-5 py-4">
              {exchangeDocuments.map((doc) => (
                <li
                  key={doc.documentId}
                  className="rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#07090C] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#F2EBDD]">
                      {doc.title}
                    </span>
                    {doc.sourceUrl && (
                      <a
                        href={doc.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-[#FFB020] hover:underline"
                      >
                        {lang === "hi" ? "मूल दस्तावेज़" : "Original"}
                      </a>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-[#F2EBDD]/75">
                    {doc.passages[0]?.text}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#0D1318]">
        <button
          type="button"
          aria-expanded={checkedOpen}
          onClick={() => setCheckedOpen((o) => !o)}
          className="flex w-full items-center justify-between px-5 py-4 text-left font-serif text-lg font-normal tracking-normal text-[#F2EBDD]"
        >
          <span>{copy.howWeChecked}</span>
          <span className="inline-flex items-center gap-2">
            <span className="font-sans text-sm text-[#F2EBDD]/65">
              {copy.blockedCount}: {analysis.quarantinedCount}
            </span>
            {checkedOpen ? (
              <ChevronUp className="h-4 w-4 text-[#F2EBDD]/65" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#F2EBDD]/65" aria-hidden="true" />
            )}
          </span>
        </button>
        {checkedOpen && (
          <div className="space-y-4 border-t border-[rgba(242,235,221,0.12)] px-5 py-4 text-sm">
            <ul className="space-y-1.5">
              {availableSources.map((s) => (
                <li
                  key={s.category}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="inline-flex items-center gap-2 text-[#F2EBDD]/85">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-[#6EE7D8]"
                      aria-hidden="true"
                    />
                    {s.providerName}
                  </span>
                  <span className="text-xs text-[#F2EBDD]/60">
                    {toPlainLabel(s.status, lang)}
                  </span>
                </li>
              ))}
              {unavailableSources.map((s) => (
                <li
                  key={s.category}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="inline-flex items-center gap-2 text-[#F2EBDD]/55">
                    <XCircle
                      className="h-4 w-4 shrink-0 text-[#FF5A4E]/70"
                      aria-hidden="true"
                    />
                    {s.providerName}
                  </span>
                  <span className="text-xs text-[#F2EBDD]/50">
                    {toPlainLabel(s.status, lang)}
                  </span>
                </li>
              ))}
            </ul>

            {blockedFindings.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-semibold text-[#FF5A4E]">
                  {copy.blockedCount}: {blockedFindings.length}
                </div>
                {blockedFindings.map((f) => (
                  <p
                    key={f.documentId}
                    className="text-sm text-[#F2EBDD]/75"
                  >
                    {f.title} — {lang === "hi" ? f.reasonHi : f.reason}
                  </p>
                ))}
              </div>
            )}

            {analysis.unresolvedQuestions.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-semibold text-[#F2EBDD]">
                  {copy.openQuestions}
                </div>
                <ul className="list-disc space-y-1 pl-5 text-[#F2EBDD]/80">
                  {analysis.unresolvedQuestions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {unavailableSources.length > 0 && (
        <p className="text-sm text-[#F2EBDD]/55">
          {lang === "hi" ? "अनुपलब्ध स्रोत: " : "Currently unavailable sources: "}
          {unavailableSources.map((s) => s.providerName).join(" · ")}
        </p>
      )}
    </div>
  );
}
