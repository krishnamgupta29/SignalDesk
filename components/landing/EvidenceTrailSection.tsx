import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, Clock, Shield } from "lucide-react";

const LIVE_COVERAGE_SUMMARY = [
  {
    source: "NSE CM Market Quotes",
    status: "DELAYED_1_3M",
    note: "NSE states ~1–3 min delay · MCP",
    tone: "text-[#146C43] border-[#146C43]/30 bg-[#146C43]/8",
  },
  {
    source: "NSE Bhavcopy History",
    status: "END_OF_DAY",
    note: "EOD closes + corporate actions · MCP",
    tone: "text-[#4B5CC4] border-[#4B5CC4]/30 bg-[#4B5CC4]/8",
  },
  {
    source: "NSE & RBI Official RSS",
    status: "OFFICIAL METADATA",
    note: "Issuer announcements & RBI policy XML",
    tone: "text-[#12231C] border-[#12231C]/25 bg-[#12231C]/5",
  },
  {
    source: "Retail Social Sentiment",
    status: "UNAVAILABLE",
    note: "Not fabricated when no feed exists",
    tone: "text-[#C96A1B] border-[#C96A1B]/35 bg-[#C96A1B]/10",
  },
];

export function EvidenceTrailSection() {
  return (
    <section
      id="evidence-trail"
      aria-labelledby="evidence-heading"
      className="border-t border-[#DCD5C6] bg-[#F1EDE3]/60 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#146C43]">
            02 · Citation Provenance
          </p>
          <h2
            id="evidence-heading"
            className="mt-3 font-serif text-3xl font-medium tracking-tight text-[#12231C] sm:text-4xl"
          >
            Every claim has a trail
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#3B4D44]">
            SignalDesk refuses to turn an ungrounded summary into fact. Every
            admitted claim links to a document ID, passage span, source trust
            tier, and timestamp — inspectable in one click inside the desk.
          </p>
        </div>

        {/* Asymmetrical Split Composition */}
        <div className="mt-12 grid gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Left: Sample Claim (Clearly Labelled Illustrative Demo) */}
          <div className="flex flex-col justify-between border border-[#DCD5C6] bg-[#FCFBF7] p-6 lg:col-span-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="border border-[#C96A1B]/40 bg-[#C96A1B]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#C96A1B]">
                  Illustrative Demo · Synthetic Entity A17
                </span>
                <span className="font-mono text-[11px] text-[#5E6F66]">
                  Bear Analyst
                </span>
              </div>

              <p className="mt-5 font-serif text-xl leading-snug text-[#12231C]">
                “Raw material cost inflation compressed EBITDA margin by 110 bps
                quarter-on-quarter despite steady volume.”
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 border border-[#146C43]/30 bg-[#146C43]/10 px-2.5 py-1 font-medium text-[#146C43]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified Citation
                </span>
                <span className="border border-[#DCD5C6] bg-[#F7F4ED] px-2.5 py-1 font-mono text-[11px] text-[#3B4D44]">
                  CLM-BEAR-A17-02
                </span>
              </div>
            </div>

            <div className="mt-6 border-t border-[#E7E1D3] pt-4 text-xs text-[#5E6F66]">
              Sample shown above uses fictional entity <strong className="text-[#12231C]">Company A17</strong> from the demo fixture — not live market data.
            </div>
          </div>

          {/* Right: Linked Source Passage & Provenance Ledger */}
          <div className="flex flex-col justify-between border border-[#12231C]/20 bg-[#FCFBF7] p-6 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E1D3] pb-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#12231C]">
                  <FileText className="h-4 w-4 text-[#4B5CC4]" aria-hidden="true" />
                  <span>Resolved Source Record · DOC-A17-FILING-02</span>
                </div>
                <span className="font-mono text-[11px] text-[#4B5CC4]">
                  Passage P2 · Primary Tier
                </span>
              </div>

              <blockquote className="mt-4 border-l-2 border-[#4B5CC4] bg-[#F7F4ED] p-4 text-sm leading-relaxed text-[#12231C]">
                “Input feedstock prices rose 8.4% sequentially during the
                quarter, trimming operating EBITDA margin by 110 bps to 16.2%
                even as plant utilisation held at 84%.”
              </blockquote>

              <dl className="mt-5 grid gap-3 text-xs sm:grid-cols-3">
                <div className="border border-[#E7E1D3] bg-[#F7F4ED]/60 p-3">
                  <dt className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#5E6F66]">
                    <Shield className="h-3 w-3" aria-hidden="true" />
                    Trust Tier
                  </dt>
                  <dd className="mt-1 font-medium text-[#12231C]">
                    Primary (Synthetic Fixture)
                  </dd>
                </div>
                <div className="border border-[#E7E1D3] bg-[#F7F4ED]/60 p-3">
                  <dt className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#5E6F66]">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    Source Timestamp
                  </dt>
                  <dd className="mt-1 font-mono text-[#12231C]">
                    2026-09-18T14:30:00Z
                  </dd>
                </div>
                <div className="border border-[#E7E1D3] bg-[#F7F4ED]/60 p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#5E6F66]">
                    Server Check
                  </dt>
                  <dd className="mt-1 font-mono text-[#146C43]">
                    resolvePassageForEntity ✓
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E1D3] pt-4">
              <span className="text-xs text-[#3B4D44]">
                In Live mode, claims cite exact NSE MCP tool provenance or official RSS URLs.
              </span>
              <Link
                href="/desk"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5CC4] hover:text-[#12231C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B5CC4]"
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
              className="border border-[#DCD5C6] bg-[#FCFBF7] px-4 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#12231C]">
                  {item.source}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span
                  className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${item.tone}`}
                >
                  {item.status}
                </span>
                <span className="text-[11px] text-[#5E6F66]">{item.note}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
