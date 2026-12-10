import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, Clock, Shield } from "lucide-react";
import { RevealHeadline, SectionAtmosphere } from "./RevealHeadline";

const LIVE_COVERAGE_SUMMARY = [
  {
    source: "NSE CM Market Quotes",
    status: "DELAYED_1_3M",
    note: "NSE states ~1–3 min delay · MCP",
    tone: "text-[#6EE7D8] border-[#6EE7D8]/35 bg-[#0E3B3A]/60",
  },
  {
    source: "NSE Bhavcopy History",
    status: "END_OF_DAY",
    note: "EOD closes + corporate actions · MCP",
    tone: "text-[#6EE7D8] border-[#6EE7D8]/35 bg-[#0E3B3A]/60",
  },
  {
    source: "NSE & RBI Official RSS",
    status: "OFFICIAL METADATA",
    note: "Issuer announcements & RBI policy XML",
    tone: "text-[#F2EBDD] border-[#F2EBDD]/25 bg-[#F2EBDD]/5",
  },
  {
    source: "Retail Social Sentiment",
    status: "UNAVAILABLE",
    note: "Not fabricated when no feed exists",
    tone: "text-[#FFB020] border-[#FFB020]/40 bg-[#FFB020]/10",
  },
];

export function EvidenceTrailSection() {
  return (
    <section
      id="evidence-trail"
      aria-labelledby="evidence-heading"
      className="relative overflow-hidden border-t border-[#F2EBDD]/12 bg-[#07090C] py-16 sm:py-24"
    >
      <SectionAtmosphere />
      <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-8">
        <div className="max-w-2xl">
          <RevealHeadline
            id="evidence-heading"
            eyebrow="02 · Citation Provenance"
            eyebrowColor="text-[#6EE7D8]"
            prefix="Every claim has a"
            highlight="trail"
          />
          <p className="mt-4 text-sm leading-relaxed text-[#F2EBDD]/80">
            SignalDesk refuses to turn an ungrounded summary into fact. Every
            admitted claim links to a document ID, passage span, source trust
            tier, and timestamp — inspectable in one click inside the desk.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Left: Clearly Labelled Illustrative Demo Claim */}
          <div className="flex flex-col justify-between border border-[#F2EBDD]/14 bg-[#07090C] p-6 lg:col-span-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="border border-[#FFB020]/45 bg-[#FFB020]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FFB020]">
                  Illustrative Demo / Synthetic · Company A17
                </span>
                <span className="font-mono text-[11px] text-[#F2EBDD]/70">
                  Bear Analyst
                </span>
              </div>

              <p className="mt-5 font-serif text-2xl leading-snug text-[#F2EBDD]">
                “Raw material cost inflation compressed EBITDA margin by 110 bps
                quarter-on-quarter despite steady volume.”
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 border border-[#6EE7D8]/35 bg-[#0E3B3A]/60 px-2.5 py-1 font-medium text-[#6EE7D8]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified Citation
                </span>
                <span className="border border-[#F2EBDD]/15 bg-[#0D1318] px-2.5 py-1 font-mono text-[11px] text-[#F2EBDD]/85">
                  CLM-BEAR-A17-02
                </span>
              </div>
            </div>

            <div className="mt-6 border-t border-[#F2EBDD]/10 pt-4 text-xs text-[#F2EBDD]/70">
              Sample shown above uses fictional entity{" "}
              <strong className="text-[#F2EBDD]">Company A17</strong> from the
              synthetic demo fixture — not live market data.
            </div>
          </div>

          {/* Right: Linked Source Passage & Provenance Ledger */}
          <div className="flex flex-col justify-between border border-[#6EE7D8]/25 bg-[#07090C] p-6 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2EBDD]/10 pb-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F2EBDD]">
                  <FileText className="h-4 w-4 text-[#6EE7D8]" aria-hidden="true" />
                  <span>Resolved Source Record · DOC-A17-FILING-02</span>
                </div>
                <span className="font-mono text-[11px] text-[#6EE7D8]">
                  Passage P2 · Primary Tier
                </span>
              </div>

              <blockquote className="mt-4 border-l-2 border-[#FFB020] bg-[#0D1318] p-4 text-sm leading-relaxed text-[#F2EBDD]">
                “Input feedstock prices rose 8.4% sequentially during the
                quarter, trimming operating EBITDA margin by 110 bps to 16.2%
                even as plant utilisation held at 84%.”
              </blockquote>

              <dl className="mt-5 grid gap-3 text-xs sm:grid-cols-3">
                <div className="border border-[#F2EBDD]/12 bg-[#0D1318] p-3">
                  <dt className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#F2EBDD]/65">
                    <Shield className="h-3 w-3" aria-hidden="true" />
                    Trust Tier
                  </dt>
                  <dd className="mt-1 font-medium text-[#F2EBDD]">
                    Primary (Synthetic Fixture)
                  </dd>
                </div>
                <div className="border border-[#F2EBDD]/12 bg-[#0D1318] p-3">
                  <dt className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#F2EBDD]/65">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    Source Timestamp
                  </dt>
                  <dd className="mt-1 font-mono text-[#F2EBDD]">
                    2026-09-18T14:30:00Z
                  </dd>
                </div>
                <div className="border border-[#F2EBDD]/12 bg-[#0D1318] p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#F2EBDD]/65">
                    Server Check
                  </dt>
                  <dd className="mt-1 font-mono text-[#6EE7D8]">
                    resolvePassageForEntity ✓
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#F2EBDD]/10 pt-4">
              <span className="text-xs text-[#F2EBDD]/75">
                In Live mode, claims cite exact NSE MCP tool provenance or official RSS URLs.
              </span>
              <Link
                href="/desk"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFB020] hover:text-[#F2EBDD]"
              >
                Inspect live citations in Desk
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Honest Source Availability Strip */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LIVE_COVERAGE_SUMMARY.map((item) => (
            <div
              key={item.source}
              className="border border-[#F2EBDD]/12 bg-[#07090C] px-4 py-3"
            >
              <div className="text-xs font-semibold text-[#F2EBDD]">
                {item.source}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span
                  className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${item.tone}`}
                >
                  {item.status}
                </span>
                <span className="text-[11px] text-[#F2EBDD]/70">{item.note}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
