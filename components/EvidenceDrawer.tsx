"use client";

import React, { useEffect, useRef } from "react";
import { X, FileText, Clock, ShieldCheck, AlertTriangle, ExternalLink } from "lucide-react";
import { Language, StructuredClaim } from "@/lib/types";
import { VerificationBadge } from "@/components/StatusBadge";

export function EvidenceDrawer({
  claim,
  lang,
  onClose,
}: {
  claim: StructuredClaim | null;
  lang: Language;
  onClose: () => void;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!claim) return;
    const prevFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      prevFocused?.focus();
    };
  }, [claim, onClose]);

  if (!claim) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Source Citation & Passage Inspector"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#1B2230] bg-[#121722] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1B2230] px-5 py-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
            <h2 className="text-sm font-semibold tracking-tight text-white">
              {lang === "hi"
                ? "स्रोत उद्धरण और गद्यांश निरीक्षक"
                : "Source Citation & Passage Inspector"}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-[#1B2230] hover:text-white focus:outline-none focus:ring-2 focus:ring-[#60A5FA]"
            aria-label="Close evidence inspector"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center gap-2">
            <VerificationBadge status={claim.verificationStatus} lang={lang} />
            <span className="rounded-md border border-[#1B2230] bg-[#0E131D] px-2 py-0.5 text-xs font-medium text-slate-300 capitalize">
              Role: {claim.role} Analyst
            </span>
            <span className="rounded-md border border-[#1B2230] bg-[#0E131D] px-2 py-0.5 text-xs font-medium text-slate-300">
              Confidence: {claim.confidence}
            </span>
          </div>

          {claim.verificationStatus !== "Verified" && (
            <div className="rounded-lg border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-3 text-xs text-[#FBBF24] flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {lang === "hi"
                  ? "यह दावा प्राथमिक स्रोत से सत्यापित नहीं है और संभावना गणना में शामिल नहीं है।"
                  : "This claim is not verified from primary sources and is excluded from confident thesis & probability calculations."}
              </span>
            </div>
          )}

          <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-4">
            <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Structured Claim
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[#F3F4F6]">
              {claim.claimText}
            </p>
            {claim.rationale && (
              <p className="mt-2 text-xs text-slate-400">{claim.rationale}</p>
            )}
          </div>

          <div className="space-y-2 rounded-lg border border-[#60A5FA]/30 bg-[#60A5FA]/5 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
                Exact Quoted Source Passage
              </span>
              <span className="font-mono text-xs text-slate-400">
                {claim.documentId} · {claim.passageId}
              </span>
            </div>
            <blockquote className="border-l-2 border-[#60A5FA] pl-3 text-sm leading-relaxed text-slate-100">
              “{claim.quotedPassage}”
            </blockquote>
          </div>

          <div className="space-y-2.5 rounded-lg border border-[#1B2230] bg-[#0E131D] p-4 text-xs">
            <div className="font-semibold uppercase tracking-wider text-slate-400">
              Document Provenance
            </div>
            <div className="grid grid-cols-[110px_1fr] gap-y-2 text-slate-300">
              <span className="text-slate-400">Citation ID</span>
              <span className="font-mono text-[#60A5FA]">
                {claim.documentId} · {claim.passageId}
              </span>
              <span className="text-slate-400">Title</span>
              <span>{claim.documentTitle ?? "Source Document"}</span>
              <span className="text-slate-400">Origin</span>
              <span>{claim.documentOrigin ?? "Backend Source Store"}</span>
              {claim.sourceUrl && (
                <>
                  <span className="text-slate-400">Source URL</span>
                  <span className="font-mono text-[11px] break-all text-[#60A5FA]">
                    {claim.sourceUrl}
                  </span>
                </>
              )}
              <span className="text-slate-400">Claim Type</span>
              <span>
                {claim.claimType === "INFERENCE"
                  ? "Inference"
                  : "Sourced Fact"}
              </span>
              <span className="text-slate-400">Trust Tier</span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" />
                {claim.trustTier ?? "Primary"}
              </span>
              <span className="text-slate-400">Topic</span>
              <span>{claim.topic}</span>
              <span className="text-slate-400">Timestamp</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {claim.sourceTimestamp}
              </span>
            </div>
          </div>

          {claim.mcpProvenance && (
            <div className="space-y-2 rounded-lg border border-[#1B2230] bg-[#0E131D] p-4 text-xs">
              <div className="font-semibold uppercase tracking-wider text-slate-400">
                Structured MCP Tool Provenance
              </div>
              <div className="grid grid-cols-[110px_1fr] gap-y-1.5 text-slate-300 font-mono text-[11px]">
                <span className="font-sans text-slate-400">Endpoint</span>
                <span className="break-all text-[#60A5FA]">
                  {claim.mcpProvenance.endpoint}
                </span>
                <span className="font-sans text-slate-400">Tool Name</span>
                <span>{claim.mcpProvenance.toolName}</span>
                <span className="font-sans text-slate-400">Args</span>
                <span>{JSON.stringify(claim.mcpProvenance.requestArgs)}</span>
                <span className="font-sans text-slate-400">Retrieved At</span>
                <span>{claim.mcpProvenance.retrievedAt}</span>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-[#1B2230] bg-[#0E131D] px-5 py-3 text-xs text-slate-400 flex items-center justify-between">
          <span>Every factual claim must resolve to a passage.</span>
          <span className="inline-flex items-center gap-1 text-[#60A5FA]">
            <ExternalLink className="h-3 w-3" /> Auditable Span
          </span>
        </div>
      </div>
    </div>
  );
}
