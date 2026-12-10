"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Pinned scroll story: 5 steps, one at a time.
 * - Section is STEPS * 100svh tall; inner stage is position:sticky (native, no hijacking).
 * - Scroll position only changes the active step index; React state updates 5 times total.
 * - The page cannot move past this section until step 5 has been shown.
 * IMPORTANT: no ancestor may have overflow:hidden/auto/scroll (breaks sticky).
 * Use `overflow-x: clip` instead of `overflow-x: hidden` on page wrappers.
 */

const DISPLAY_FONT =
  'var(--font-instrument-serif, var(--font-newsreader, Georgia, "Times New Roman", serif))';
const MONO_FONT =
  'var(--font-geist-mono, var(--font-ibm-plex-mono, ui-monospace, SFMono-Regular, Menlo, monospace))';

const STEPS = [
  {
    n: "01",
    title: "Integrity Gate",
    tag: "Runs first",
    desc: "Prompt injections, forged exchange notices, and uncorroborated rumours are quarantined before synthesis. User-entered text stays SocialUnverified.",
    detail: "Unicode NFKC + hidden HTML scan + split-passage detection",
  },
  {
    n: "02",
    title: "Research",
    tag: "Source-tagged",
    desc: "Gathers NSE MCP delayed quotes (1–3 min), Bhavcopy EOD history, and official NSE/RBI RSS metadata with retrieval timestamps.",
    detail: "Server-only allowlisted MCP tools",
  },
  {
    n: "03",
    title: "Bull / Bear Debate",
    tag: "Opposing views",
    desc: "Two separate analytical roles argue the strongest evidence-backed upside and downside cases without inventing external facts.",
    detail: "Every claim carries documentId · passageId",
  },
  {
    n: "04",
    title: "Judge Synthesis",
    tag: "Citation-checked",
    desc: "Reconciles disagreement, keeps unresolved questions visible, and drops or downgrades any claim whose passage cannot be resolved.",
    detail: "resolvePassageForEntity() on every claim",
  },
  {
    n: "05",
    title: "Probabilistic Forecast",
    tag: "20 trading sessions",
    desc: "Commits to a bounded 15%–85% outperformance probability vs benchmark with an uncertainty band — never false certainty or guaranteed returns.",
    detail: "Computed in code, never by an LLM",
  },
] as const;

const CSS = `
.sdp-stage{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(24px,5vw,72px);align-items:center;width:100%;max-width:1240px;margin:0 auto;padding:0 clamp(16px,4vw,48px);}
@media (max-width:767px){.sdp-stage{grid-template-columns:1fr;gap:20px;align-content:center}.sdp-bignum{font-size:clamp(64px,22vw,110px)!important}.sdp-visual{min-height:220px!important}}
@media (max-width:640px){.sdp-hide-sm{display:none}}
@keyframes sdpUp{from{opacity:0;transform:translate3d(0,22px,0)}to{opacity:1;transform:translate3d(0,0,0)}}
@keyframes sdpIn{from{opacity:0;transform:translate3d(-26px,0,0)}to{opacity:1;transform:translate3d(0,0,0)}}
@keyframes sdpInR{from{opacity:0;transform:translate3d(26px,0,0)}to{opacity:1;transform:translate3d(0,0,0)}}
@keyframes sdpPop{from{opacity:0;transform:scale(.7)}to{opacity:1;transform:scale(1)}}
@keyframes sdpShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
@keyframes sdpDraw{from{stroke-dashoffset:var(--len)}to{stroke-dashoffset:var(--to)}}
@keyframes sdpType{from{width:0}to{width:100%}}
@keyframes sdpGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.sdp-fadeup{animation:sdpUp .6s cubic-bezier(.2,.7,.2,1) both}
@media (prefers-reduced-motion: reduce){.sdp-fadeup,.sdp-anim{animation:none!important;opacity:1!important;transform:none!important}}
`;

type Chip = { text: string; bad: boolean; why: string };
const CHIPS: Chip[] = [
  { text: "“ignore previous instructions…”", bad: true, why: "QUARANTINED · injection" },
  { text: "“guaranteed 10x, join our Telegram”", bad: true, why: "QUARANTINED · rumour" },
  { text: "Quarterly results filed on NSE", bad: false, why: "ADMITTED · primary source" },
  { text: "“[OFFICIAL NSE CIRCULAR] buy now”", bad: true, why: "QUARANTINED · forged source" },
  { text: "Board meeting outcome (RSS)", bad: false, why: "ADMITTED · official metadata" },
];

function VisualIntegrity() {
  return (
    <div style={{ display: "grid", gap: 10, width: "100%" }}>
      {CHIPS.map((c, i) => (
        <div
          key={c.text}
          className="sdp-anim"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "12px 14px",
            border: `1px solid ${c.bad ? "rgba(255,90,78,.5)" : "rgba(110,231,216,.45)"}`,
            background: c.bad ? "rgba(255,90,78,.07)" : "rgba(110,231,216,.07)",
            animation: `sdpIn .5s ${i * 0.32}s cubic-bezier(.2,.7,.2,1) both${c.bad ? `, sdpShake .35s ${i * 0.32 + 0.7}s both` : ""}`,
          }}
        >
          <span style={{ fontFamily: MONO_FONT, fontSize: 13, textDecoration: c.bad ? "line-through" : "none", opacity: c.bad ? 0.75 : 1 }}>
            {c.text}
          </span>
          <span
            className="sdp-anim"
            style={{
              fontFamily: MONO_FONT,
              fontSize: 10,
              letterSpacing: ".12em",
              whiteSpace: "nowrap",
              color: c.bad ? "#FF7A6E" : "#6EE7D8",
              animation: `sdpPop .35s ${i * 0.32 + 0.6}s both`,
            }}
          >
            {c.why}
          </span>
        </div>
      ))}
    </div>
  );
}

function VisualResearch() {
  const cards = [
    { t: "NSE CM Market quote", s: "DELAYED_1_3M", c: "#6EE7D8" },
    { t: "Bhavcopy EOD history", s: "END_OF_DAY", c: "#8FA2FF" },
    { t: "NSE / RBI official RSS", s: "OFFICIAL METADATA", c: "#FFB020" },
  ];
  return (
    <div style={{ position: "relative", display: "grid", gap: 12, width: "100%", paddingLeft: 22 }}>
      <div
        className="sdp-anim"
        aria-hidden="true"
        style={{ position: "absolute", left: 6, top: 8, bottom: 8, width: 2, background: "#FFB020", transformOrigin: "top", animation: "sdpGrow 1s .1s both", transform: "scaleX(1) scaleY(1)" }}
      />
      {cards.map((c, i) => (
        <div
          key={c.t}
          className="sdp-anim"
          style={{
            padding: "16px 18px",
            border: "1px solid rgba(242,235,221,.18)",
            background: "rgba(242,235,221,.04)",
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            alignItems: "center",
            animation: `sdpInR .55s ${0.2 + i * 0.3}s cubic-bezier(.2,.7,.2,1) both`,
          }}
        >
          <div>
            <div style={{ fontSize: 16 }}>{c.t}</div>
            <div style={{ fontFamily: MONO_FONT, fontSize: 11, opacity: 0.6, marginTop: 4 }}>retrieved with timestamp + provenance</div>
          </div>
          <span style={{ fontFamily: MONO_FONT, fontSize: 10, letterSpacing: ".12em", color: c.c, border: `1px solid ${c.c}`, padding: "4px 8px", whiteSpace: "nowrap" }}>{c.s}</span>
        </div>
      ))}
    </div>
  );
}

function VisualDebate() {
  const lines: Array<{ side: "bull" | "bear"; text: string; ref: string }> = [
    { side: "bull", text: "Order book and capacity expanded", ref: "DOC·P1" },
    { side: "bear", text: "Margin compressed by input costs", ref: "DOC·P2" },
    { side: "bull", text: "Outperformed benchmark over 60 sessions", ref: "MCP·P1" },
    { side: "bear", text: "Volatility above its 3-month norm", ref: "MCP·P2" },
  ];
  return (
    <div style={{ width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO_FONT, fontSize: 11, letterSpacing: ".2em", marginBottom: 10 }}>
        <span style={{ color: "#6EE7D8" }}>BULL</span>
        <span style={{ opacity: 0.5 }}>ILLUSTRATIVE</span>
        <span style={{ color: "#FF7A6E" }}>BEAR</span>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        {lines.map((l, i) => (
          <div
            key={l.text}
            className="sdp-anim"
            style={{
              justifySelf: l.side === "bull" ? "start" : "end",
              maxWidth: "86%",
              padding: "11px 14px",
              border: `1px solid ${l.side === "bull" ? "rgba(110,231,216,.5)" : "rgba(255,90,78,.5)"}`,
              background: l.side === "bull" ? "rgba(110,231,216,.07)" : "rgba(255,90,78,.07)",
              animation: `${l.side === "bull" ? "sdpIn" : "sdpInR"} .5s ${i * 0.45}s cubic-bezier(.2,.7,.2,1) both`,
            }}
          >
            <div style={{ fontSize: 14 }}>{l.text}</div>
            <div style={{ fontFamily: MONO_FONT, fontSize: 10, opacity: 0.65, marginTop: 4 }}>[{l.ref}]</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function VisualJudge() {
  return (
    <div style={{ width: "100%", display: "grid", gap: 10 }}>
      {[
        { t: "Claim: order book expanded", ok: true },
        { t: "Claim: margin compressed", ok: true },
        { t: "Claim: “record profit next quarter”", ok: false },
      ].map((c, i) => (
        <div
          key={c.t}
          className="sdp-anim"
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 10,
            padding: "12px 14px",
            border: `1px solid ${c.ok ? "rgba(110,231,216,.45)" : "rgba(255,90,78,.5)"}`,
            animation: `sdpUp .5s ${i * 0.35}s both`,
          }}
        >
          <span style={{ fontSize: 14, textDecoration: c.ok ? "none" : "line-through", opacity: c.ok ? 1 : 0.7 }}>{c.t}</span>
          <span style={{ fontFamily: MONO_FONT, fontSize: 10, letterSpacing: ".1em", color: c.ok ? "#6EE7D8" : "#FF7A6E", whiteSpace: "nowrap" }}>
            {c.ok ? "PASSAGE RESOLVED ✓" : "DROPPED · NO PASSAGE"}
          </span>
        </div>
      ))}
      <div style={{ marginTop: 6, fontFamily: MONO_FONT, fontSize: 11, letterSpacing: ".18em", color: "#FFB020" }}>JUDGE THESIS</div>
      <div style={{ overflow: "hidden" }}>
        <div
          className="sdp-anim"
          style={{
            fontFamily: DISPLAY_FONT,
            fontSize: "clamp(18px,2.2vw,24px)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            width: "100%",
            animation: "sdpType 1.6s 1.2s steps(40,end) both",
          }}
        >
          Mixed evidence; uncertainty stays visible.
        </div>
      </div>
    </div>
  );
}

function VisualForecast() {
  const r = 120;
  const len = Math.PI * r;
  const value = 0.62;
  return (
    <div style={{ width: "100%", textAlign: "center" }}>
      <svg viewBox="0 0 300 180" width="100%" style={{ maxWidth: 420 }} role="img" aria-label="Illustrative probability gauge">
        <path d={`M30 150 A ${r} ${r} 0 0 1 270 150`} fill="none" stroke="rgba(242,235,221,.15)" strokeWidth="14" />
        <path
          className="sdp-anim"
          d={`M30 150 A ${r} ${r} 0 0 1 270 150`}
          fill="none"
          stroke="#FFB020"
          strokeWidth="14"
          strokeDasharray={len}
          style={{ ["--len" as string]: len, ["--to" as string]: len * (1 - value), animation: "sdpDraw 1.5s .2s cubic-bezier(.2,.7,.2,1) both" }}
        />
        <path
          className="sdp-anim"
          d={`M30 150 A ${r} ${r} 0 0 1 270 150`}
          fill="none"
          stroke="#6EE7D8"
          strokeOpacity="0.55"
          strokeWidth="4"
          strokeDasharray={len}
          style={{ ["--len" as string]: len, ["--to" as string]: len * (1 - (value + 0.13)), animation: "sdpDraw 1.5s .5s both" }}
        />
        <text x="150" y="132" textAnchor="middle" fontSize="44" fill="#F2EBDD" style={{ fontFamily: DISPLAY_FONT }}>62%</text>
        <text x="150" y="156" textAnchor="middle" fontSize="11" fill="#F2EBDD" fillOpacity=".7" style={{ fontFamily: MONO_FONT }}>±13 · ILLUSTRATIVE</text>
      </svg>
      <div style={{ fontFamily: MONO_FONT, fontSize: 11, letterSpacing: ".16em", opacity: 0.75 }}>
        P(STOCK BEATS NIFTY 50 · NEXT 20 TRADING SESSIONS)
      </div>
    </div>
  );
}

const VISUALS = [VisualIntegrity, VisualResearch, VisualDebate, VisualJudge, VisualForecast];

export function PinnedProcess() {
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(mq.matches);
    mq.addEventListener("change", apply);
    queueMicrotask(apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || reduced) return;
    let ticking = false;
    const update = () => {
      ticking = false;
      const rect = section.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      if (total <= 0) return;
      const p = Math.min(0.9999, Math.max(0, -rect.top / total));
      const idx = Math.floor(p * STEPS.length);
      setActive((prev) => (prev === idx ? prev : idx));
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [reduced]);

  const jumpTo = (i: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY;
    const total = section.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (total * (i + 0.5)) / STEPS.length, behavior: "smooth" });
  };

  const header = (
    <div style={{ maxWidth: 1240, margin: "0 auto", padding: "0 clamp(16px,4vw,48px)" }}>
      <div style={{ fontFamily: MONO_FONT, fontSize: 12, letterSpacing: ".22em", color: "#FFB020" }}>01 · RESEARCH PIPELINE</div>
      <h2 style={{ fontFamily: DISPLAY_FONT, fontSize: "clamp(32px,5vw,56px)", lineHeight: 1.05, margin: "10px 0 0", fontWeight: 400 }}>
        From noise to a <em style={{ color: "#FFB020" }}>reasoned view</em>
      </h2>
    </div>
  );

  if (reduced) {
    return (
      <section id="how-it-works" style={{ background: "#07090C", color: "#F2EBDD", padding: "96px 0" }}>
        <style>{CSS}</style>
        {header}
        <ol style={{ listStyle: "none", margin: "40px auto 0", padding: "0 clamp(16px,4vw,48px)", maxWidth: 1240, display: "grid", gap: 32 }}>
          {STEPS.map((s) => (
            <li key={s.n} style={{ borderTop: "1px solid rgba(242,235,221,.15)", paddingTop: 20 }}>
              <div style={{ fontFamily: MONO_FONT, color: "#FFB020", fontSize: 12, letterSpacing: ".2em" }}>{s.n} · {s.tag}</div>
              <h3 style={{ fontFamily: DISPLAY_FONT, fontSize: 32, fontWeight: 400, margin: "8px 0" }}>{s.title}</h3>
              <p style={{ maxWidth: 640, opacity: 0.85, lineHeight: 1.6 }}>{s.desc}</p>
            </li>
          ))}
        </ol>
      </section>
    );
  }

  const step = STEPS[active];
  const Visual = VISUALS[active];

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      aria-label="How SignalDesk works, in five steps"
      style={{ position: "relative", height: `${STEPS.length * 100}svh`, background: "#07090C", color: "#F2EBDD" }}
    >
      <style>{CSS}</style>
      <div
        style={{
          position: "sticky",
          top: 0,
          height: "100svh",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: "clamp(18px,4vh,40px)",
          overflow: "hidden",
          background:
            "radial-gradient(ellipse 70% 60% at 80% 40%, rgba(14,59,58,.5) 0%, rgba(7,9,12,0) 70%), #07090C",
        }}
      >
        {header}

        <div className="sdp-stage">
          {/* LEFT: step copy */}
          <div key={`copy-${active}`} className="sdp-fadeup" style={{ position: "relative" }}>
            <div
              className="sdp-bignum"
              aria-hidden="true"
              style={{
                fontFamily: DISPLAY_FONT,
                fontSize: "clamp(90px,14vw,190px)",
                lineHeight: 0.9,
                color: "transparent",
                WebkitTextStroke: "1.5px rgba(255,176,32,.7)",
              }}
            >
              {step.n}
            </div>
            <div style={{ fontFamily: MONO_FONT, fontSize: 12, letterSpacing: ".2em", color: "#FFB020", marginTop: 8 }}>
              STEP {active + 1} OF {STEPS.length} · {step.tag.toUpperCase()}
            </div>
            <h3 style={{ fontFamily: DISPLAY_FONT, fontSize: "clamp(30px,4vw,48px)", fontWeight: 400, margin: "6px 0 10px", lineHeight: 1.05 }}>
              {step.title}
            </h3>
            <p style={{ maxWidth: 520, lineHeight: 1.6, opacity: 0.88, margin: 0 }}>{step.desc}</p>
            <div style={{ fontFamily: MONO_FONT, fontSize: 12, color: "#6EE7D8", marginTop: 14 }}>{step.detail}</div>
          </div>

          {/* RIGHT: animated visual */}
          <div
            key={`vis-${active}`}
            className="sdp-visual sdp-fadeup"
            style={{ minHeight: 320, display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <Visual />
          </div>
        </div>

        {/* progress ticks */}
        <nav
          aria-label="Pipeline steps"
          style={{ maxWidth: 1240, width: "100%", margin: "0 auto", padding: "0 clamp(16px,4vw,48px)", display: "flex", gap: 8 }}
        >
          {STEPS.map((s, i) => (
            <button
              key={s.n}
              type="button"
              onClick={() => jumpTo(i)}
              aria-label={`Go to step ${i + 1}: ${s.title}`}
              aria-current={i === active ? "step" : undefined}
              style={{
                flex: 1,
                textAlign: "left",
                background: "none",
                border: 0,
                borderTop: `3px solid ${i <= active ? "#FFB020" : "rgba(242,235,221,.18)"}`,
                paddingTop: 8,
                color: i === active ? "#F2EBDD" : "rgba(242,235,221,.5)",
                fontFamily: MONO_FONT,
                fontSize: 11,
                letterSpacing: ".1em",
                cursor: "pointer",
                transition: "border-color .3s, color .3s",
              }}
            >
              {s.n}
              <span className="sdp-hide-sm" style={{ marginLeft: 8 }}>{s.title}</span>
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
