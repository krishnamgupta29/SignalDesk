"use client";

import React from "react";
import { BookOpen, Cpu, Database, Lock, ShieldCheck } from "lucide-react";
import { AnalysisResult, Language, MarketRecordDTO } from "@/lib/types";

export function MethodologyView({
  mode,
  marketRecord,
  analysis,
  lang,
}: {
  mode: "demo" | "live";
  marketRecord: MarketRecordDTO | null;
  analysis: AnalysisResult | null;
  lang: Language;
}) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#FFB020]" />
          <h2 className="font-serif text-xl font-normal tracking-tight text-[#F2EBDD]">
            {lang === "hi"
              ? "कार्यप्रणाली, डेटा सीमा और सुरक्षा नियम"
              : "Methodology, Data Provenance & Guardrails"}
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-[#F2EBDD]/80">
          {lang === "hi"
            ? "SignalDesk भारतीय खुदरा निवेशकों के लिए एक शैक्षणिक शोध प्रणाली है। डेमो डेटा और लाइव बाज़ार डेटा को सख्ती से अलग रखा जाता है।"
            : "SignalDesk is an educational research workspace for first-time Indian retail investors. Synthetic demo fixtures and live NSE provider feeds are strictly separated."}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
            <Database className="h-4 w-4 text-[#FFB020]" />
            Active Source & Data Delay Status
          </div>
          <p className="text-[#F2EBDD]/80 leading-relaxed">
            Selected Mode:{" "}
            <span className="font-mono text-[#FFB020]">
              {mode.toUpperCase()}
            </span>
            <br />
            Provider:{" "}
            <span className="font-mono">
              {marketRecord?.providerName ?? "N/A"}
            </span>
            <br />
            Delay Status:{" "}
            <span className="font-mono">
              {marketRecord?.dataDelayStatus ?? "UNAVAILABLE"}
            </span>
            <br />
            Cutoff:{" "}
            <span className="font-mono">
              {analysis?.datasetCutoff ?? marketRecord?.dataTimestamp ?? "N/A"}
            </span>
            <br />
            Live mode never silently falls back to synthetic demo data.
          </p>
        </div>

        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
            <Cpu className="h-4 w-4 text-[#6EE7D8]" />
            5-Role Pipeline & Model Disclosure
          </div>
          <p className="text-[#F2EBDD]/80 leading-relaxed">
            Active Engine:{" "}
            <span className="font-mono text-[#6EE7D8]">
              {analysis?.engineMode ?? "LOCAL_DETERMINISTIC"}
            </span>{" "}
            ({analysis?.modelName ?? "deterministic-rule-engine-v2"})
            <br />
            {analysis?.agentExecution && (
              <>
                Execution Mode:{" "}
                <span className="font-mono">
                  {analysis.agentExecution.mode}
                </span>{" "}
                ({analysis.agentExecution.externalCallsCount} external LLM
                call(s))
                <br />
                Roles:{" "}
                <span className="font-mono">
                  {analysis.agentExecution.rolesExecuted.join(" → ")}
                </span>
                <br />
                {analysis.agentExecution.fallbackReason && (
                  <span className="text-[#FFB020]">
                    Fallback: {analysis.agentExecution.fallbackReason}
                    <br />
                  </span>
                )}
              </>
            )}
            Quantitative probabilities come from a logistic model, never invented
            by an LLM.
          </p>
        </div>

        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
            <Lock className="h-4 w-4 text-[#FF5A4E]" />
            Citation & Manipulation Guardrails
          </div>
          <p className="text-[#F2EBDD]/80 leading-relaxed">
            Every factual claim resolves to an entity-scoped{" "}
            <code className="font-mono text-[#6EE7D8]">[documentId · passageId]</code>. Uncorroborated social claims
            are marked <code className="font-mono text-[#FFB020]">Unverified</code>; prompt injections, rumours, and
            malformed timestamps are quarantined before synthesis.
          </p>
        </div>

        <div className="rounded-xl border border-[#F2EBDD]/14 bg-[#0D1318] p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-serif text-base font-normal tracking-tight text-[#F2EBDD]">
            <ShieldCheck className="h-4 w-4 text-[#6EE7D8]" />
            Educational-Use & Paper-Only Disclosure
          </div>
          <p className="text-[#F2EBDD]/80 leading-relaxed">
            Paper portfolio only (20% position cap, 35% sector cap, 12% drawdown
            limit). No real-money trades, no brokerage connection, and no
            investment advice.
          </p>
        </div>
      </div>
    </div>
  );
}
