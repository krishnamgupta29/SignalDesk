"use client";

import React, { useEffect, useRef } from "react";
import { X, FileText, Clock, ShieldCheck, AlertTriangle, ExternalLink } from "lucide-react";
import { Language, StructuredClaim } from "@/lib/types";
import { toPlainLabel } from "@/lib/i18n";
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
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#F2EBDD]/14 bg-[#0D1318] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#F2EBDD]/12 px-5 py-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#6EE7D8]" aria-hidden="true" />
            <h2 className="font-serif text-lg font-normal tracking-tight text-[#F2EBDD]">
              {lang === "hi"
                ? "स्रोत उद्धरण और गद्यांश निरीक्षक"
                : "Source Citation & Passage Inspector"}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#F2EBDD]/70 hover:bg-[#07090C] hover:text-[#FFB020] focus:outline-none focus:ring-2 focus:ring-[#FFB020]"
            aria-label="Close evidence inspector"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center gap-2">
            <VerificationBadge status={claim.verificationStatus} lang={lang} />
            <span className="border border-[#F2EBDD]/14 bg-[#07090C] px-2 py-0.5 font-mono text-[11px] text-[#F2EBDD]/80 capitalize">
              Role: {claim.role} Analyst
            </span>
            <span className="border border-[#F2EBDD]/14 bg-[#07090C] px-2 py-0.5 font-mono text-[11px] text-[#F2EBDD]/80">
              Confidence: {claim.confidence}
            </span>
          </div>

          {claim.verificationStatus !== "Verified" && (
            <div className="border border-[#FFB020]/40 bg-[#FFB020]/10 p-3 text-xs text-[#FFB020] flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {lang === "hi"
                  ? "यह दावा प्राथमिक स्रोत से सत्यापित नहीं है और संभावना गणना में शामिल नहीं है।"
                  : "This claim is not verified from primary sources and is excluded from confident thesis & probability calculations."}
              </span>
            </div>
          )}

          <div className="border border-[#F2EBDD]/14 bg-[#07090C] p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#F2EBDD]/60">
              Structured Claim
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[#F2EBDD]">
              {claim.claimText}
            </p>
            {claim.rationale && (
              <p className="mt-2 text-xs text-[#F2EBDD]/65">{claim.rationale}</p>
            )}
          </div>

          <div className="space-y-2 border border-[#6EE7D8]/30 bg-[#0E3B3A]/25 p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#6EE7D8]">
                Exact Quoted Source Passage
              </span>
              <span className="font-mono text-xs text-[#F2EBDD]/65">
                {claim.documentId} · {claim.passageId}
              </span>
            </div>
            <blockquote className="border-l-2 border-[#FFB020] pl-3 text-sm leading-relaxed text-[#F2EBDD]">
              “{claim.quotedPassage}”
            </blockquote>
          </div>

          <div className="space-y-2.5 border border-[#F2EBDD]/14 bg-[#07090C] p-4 text-xs">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F2EBDD]/65">
              Document Provenance
            </div>
            <div className="grid grid-cols-[110px_1fr] gap-y-2 text-[#F2EBDD]/85">
              <span className="text-[#F2EBDD]/60">Citation ID</span>
              <span className="font-mono text-[#FFB020]">
                {claim.documentId} · {claim.passageId}
              </span>
              <span className="text-[#F2EBDD]/60">Title</span>
              <span>{claim.documentTitle ?? "Source Document"}</span>
              <span className="text-[#F2EBDD]/60">Origin</span>
              <span>{claim.documentOrigin ?? "Backend Source Store"}</span>
              {claim.sourceUrl && (
                <>
                  <span className="text-[#F2EBDD]/60">Source URL</span>
                  <span className="font-mono text-[11px] break-all text-[#6EE7D8]">
                    {claim.sourceUrl}
                  </span>
                </>
              )}
              <span className="text-[#F2EBDD]/60">Claim Type</span>
              <span>
                {claim.claimType === "INFERENCE"
                  ? "Inference"
                  : "Sourced Fact"}
              </span>
              <span className="text-[#F2EBDD]/60">Trust Tier</span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#6EE7D8]" aria-hidden="true" />
                {toPlainLabel(claim.trustTier ?? "Primary", lang)}
              </span>
              <span className="text-[#F2EBDD]/60">Topic</span>
              <span>{claim.topic}</span>
              <span className="text-[#F2EBDD]/60">Timestamp</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock className="h-3.5 w-3.5 text-[#F2EBDD]/60" aria-hidden="true" />
                {claim.sourceTimestamp}
              </span>
            </div>
          </div>

          {claim.mcpProvenance && (
            <div className="space-y-2 border border-[#F2EBDD]/14 bg-[#07090C] p-4 text-xs">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F2EBDD]/65">
                Structured MCP Tool Provenance
              </div>
              <div className="grid grid-cols-[110px_1fr] gap-y-1.5 text-[#F2EBDD]/85 font-mono text-[11px]">
                <span className="font-sans text-[#F2EBDD]/60">Endpoint</span>
                <span className="break-all text-[#6EE7D8]">
                  {claim.mcpProvenance.endpoint}
                </span>
                <span className="font-sans text-[#F2EBDD]/60">Tool Name</span>
                <span>{claim.mcpProvenance.toolName}</span>
                <span className="font-sans text-[#F2EBDD]/60">Args</span>
                <span>{JSON.stringify(claim.mcpProvenance.requestArgs)}</span>
                <span className="font-sans text-[#F2EBDD]/60">Retrieved At</span>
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
