"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { AnalysisResult, Language, MarketRecordDTO } from "@/lib/types";
import { t, toPlainLabel } from "@/lib/i18n";

export function AboutAnswerDrawer({
  isOpen,
  mode,
  marketRecord,
  analysis,
  lang,
  onClose,
}: {
  isOpen: boolean;
  mode: "demo" | "live";
  marketRecord: MarketRecordDTO | null;
  analysis: AnalysisResult | null;
  lang: Language;
  onClose: () => void;
}) {
  const copy = t(lang);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const engineLabel = toPlainLabel(
    analysis?.engineMode ?? "LOCAL_DETERMINISTIC",
    lang
  );
  const delayLabel = marketRecord?.dataDelayStatus
    ? toPlainLabel(marketRecord.dataDelayStatus, lang)
    : copy.unavailable;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#07090C]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-answer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-[rgba(242,235,221,0.12)] bg-[#0D1318] text-[#F2EBDD] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[rgba(242,235,221,0.12)] px-5 py-4">
          <h2
            id="about-answer-title"
            className="font-serif text-xl font-normal text-[#F2EBDD]"
          >
            {copy.aboutThisAnswer}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg border border-[rgba(242,235,221,0.12)] bg-[#07090C] p-1.5 text-[#F2EBDD]/75 hover:border-[#FFB020] hover:text-[#F2EBDD]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-base leading-relaxed">
          <div className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#07090C] p-4 space-y-2">
            <h3 className="text-sm font-semibold text-[#FFB020]">
              {lang === "hi" ? "डेटा और स्रोत" : "Data & freshness"}
            </h3>
            <dl className="space-y-1.5 text-sm text-[#F2EBDD]/80">
              <div className="flex justify-between gap-3">
                <dt className="text-[#F2EBDD]/55">Mode</dt>
                <dd>{mode === "live" ? copy.liveMode : copy.demoMode}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#F2EBDD]/55">Provider</dt>
                <dd className="text-right">
                  {marketRecord?.providerName ?? copy.unavailable}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#F2EBDD]/55">Status</dt>
                <dd>{delayLabel}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#F2EBDD]/55">Cutoff</dt>
                <dd className="font-mono text-xs">
                  {analysis?.datasetCutoff ??
                    marketRecord?.dataTimestamp ??
                    "N/A"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#07090C] p-4 space-y-2">
            <h3 className="text-sm font-semibold text-[#6EE7D8]">
              {lang === "hi" ? "विश्लेषण इंजन" : "Analysis engine"}
            </h3>
            <p className="text-sm text-[#F2EBDD]/80">
              {engineLabel}
              {analysis?.agentExecution
                ? ` (${analysis.agentExecution.externalCallsCount} external model call(s))`
                : ""}
            </p>
            <p className="text-sm text-[#F2EBDD]/65">
              {lang === "hi"
                ? "संभावनाएं एक गणितीय मॉडल से निकाली जाती हैं, किसी LLM द्वारा अनुमानित नहीं।"
                : "Forecast probabilities come from a quantitative baseline model and are never invented by a language model."}
            </p>
          </div>

          <div className="rounded-[14px] border border-[rgba(242,235,221,0.12)] bg-[#07090C] p-4 space-y-2">
            <h3 className="text-sm font-semibold text-[#F2EBDD]">
              {lang === "hi" ? "सुरक्षा और पेपर ट्रेडिंग" : "Guardrails"}
            </h3>
            <p className="text-sm text-[#F2EBDD]/80">
              {lang === "hi"
                ? "हर दावा किसी स्रोत गद्यांश से जुड़ा होता है। अपुष्ट अफवाहें और प्रॉम्प्ट इंजेक्शन अलग कर दिए जाते हैं। यह केवल शैक्षणिक पेपर पोर्टफोलियो (20% स्टॉक सीमा, 35% सेक्टर सीमा, 12% ड्रॉडाउन सीमा) है।"
                : "Every factual claim links to a verified source passage. Unverified rumours and prompt-injection attempts are blocked before synthesis. Paper portfolio limits (20% single stock, 35% sector, 12% drawdown) are enforced on the server."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
