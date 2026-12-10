# SignalDesk — *Evidence first. Uncertainty visible.*

## 1. Problem & Solution
First-time Indian retail investors often rely on unverified social tips and opaque commentary without seeing source evidence or downside risk. **SignalDesk** is an educational AI-assisted research desk that pairs a multi-role analyst workflow with strict passage-level citations, prompt-injection/rumour quarantine, quantitative probability forecasts, and cap-enforced paper portfolio risk guardrails.

---

## 2. Data-Source Clarification
> On 9 Dec 2026 at 10:01 PM, in reply to a written question about the handbook's data-source rules, the PromptWaves WhatsApp group admin replied: 'just use live market data'. A screenshot of this exchange is included at `docs/data-source-clarification.png`. SignalDesk therefore defaults to its working live NSE MCP and official RBI/NSE RSS sources, while keeping the synthetic demonstration fixture available only as an explicitly labelled demo/test mode.

---

## 3. Data Providers: Live vs. Synthetic Demo Mode
- **Default (`SIGNALDESK_DATA_MODE=live`, also the initial UI mode):** Uses the working live NSE MCP source for challenge-facing market data. Provider/network failures are shown explicitly; live mode never falls back to synthetic values.
- **Demo Mode (`SIGNALDESK_DATA_MODE=demo` or UI `Demo Fixture` toggle):** Uses `SyntheticDemoProvider` (`lib/data/providers/synthetic-demo.ts`) with fictional entities (`Company A17`, `Company B04`, `Company C12`) and `dataDelayStatus: "SYNTHETIC_FIXTURE"`. Use for UI walkthroughs and synthetic security test scenarios only.
- **Live NSE MCP (`NseMcpProvider`):**
  - Connects server-side via `@modelcontextprotocol/sdk` (`v1.32.2`, `StreamableHTTPClientTransport`) to NSE's two no-auth endpoints (`https://mcp.nseindia.in/cmmkt/mcp` and `https://mcp.nseindia.in/bhavcopy/cm/mcp`) using a fixed read-only allowlist (`cm_get_stock_quote` for delayed quotes; `get_stock_history`, `get_index_history`, `get_corporate_actions` for EOD history). **Informational/educational use only; NSE data must NOT be used for model training or fine-tuning, and SignalDesk is not endorsed by NSE.**
  - **Yahoo Finance:** Not offered as a provider. The chart endpoint in this adapter is undocumented and there is no supported public market-data API configured; the adapter returns `DISABLED_BY_POLICY`.
  - **Upstox Developer API v2:** Not offered as a provider. Upstox's current API usage policy prohibits educational and paper-trading platforms from showing API market data to their users, whether the platform is free or paid.
  - **Official NSE Announcements RSS (`fetchLiveResearchSources`):** Reads NSE's publicly listed `Online_announcements.xml` feed server-side with a timeout, 1 MB body cap, symbol/company matching, passage citations, and five-minute cache. This produces live issuer filing metadata and press-release headlines without scraping attached PDFs. Filings are marked `OK` when the official feed is reachable, including when no matching item is in its current window. News is `OK` only when a matching issuer press release exists; independent journalism and sentiment remain unavailable.
- **Strict Separation:** Live mode **never** silently falls back to synthetic demo data (`Company A17/B04/C12`) for prices, research, forecasts, or portfolios.

---

## 3A. Final Readiness: Working vs. Unavailable
| Area | Current status | Evidence / limitation |
|---|---|---|
| Data-source context | Live market default | On 9 Dec 2026 at 10:01 PM, in reply to a written question about the handbook's data-source rules, the PromptWaves WhatsApp group admin replied: 'just use live market data' (screenshot at `docs/data-source-clarification.png`). |
| Official NSE MCP prices | Connected | CM Market quote is delayed (NSE states ~1–3 minutes); Bhavcopy is EOD. Live mode has no synthetic fallback; if upstream fails, a cached real live snapshot (`SNAPSHOT_CACHED`) is served if available. |
| Corporate actions | Connected; historical prices remain unadjusted | Corporate actions use the same rolling 3-month range. Suspected >35% discontinuities cause historical replay windows and portfolio metrics to be withheld. |
| NSE & RBI official RSS feeds | Connected via official RSS | Live NSE issuer announcements (`Online_announcements.xml`) and official RBI RSS (`pressreleases_rss.xml`, `notifications_rss.xml`) are parsed server-side. Independent journalism and sentiment remain `UNAVAILABLE`. |
| Agents | Deterministic pipeline works; Gemini is optional | Without `GEMINI_API_KEY`, execution is `LOCAL_DETERMINISTIC` with `0` external calls. With a valid server-side key, four Gemini calls run for Research, Bull, Bear, and Judge with `<document>` isolation and citation post-validation. |
| Forecast | 20-session probability; uncalibrated | Event: stock total return exceeds NIFTY 50 total return over the next 20 trading sessions. Historical price-only replay is not calibration of the live multi-agent pipeline. |
| Citations and integrity | Source-bound citations and deterministic quarantine | Unicode NFKC + zero-width/hidden-HTML normalization, split-passage scanning, EN/Hinglish injection rules, entity-scoped passage resolution, and MCP provenance. |
| Paper risk | Caps enforced server-side | 8-symbol multi-stock NSE universe across 5 sectors; 20% single-position, 35% sector, 12% drawdown guardrail enforced in code. |
| Public final demo | Pending final deploy (`<FINAL_PRODUCTION_URL>`) | `vercel.json` (`bom1`, `maxDuration: 30`) and `GET /api/health` are configured; `localhost:3000` is local only until deployed. |

Final status claims must match connected sources, current environment, and observed deployment.
---

## 4. Multi-Role Analysis Architecture
Implemented in `lib/analysis/engine.ts`, `lib/analysis/integrity.ts`, and `lib/analysis/llm-provider.ts`:
1. **Integrity Analyst (`runIntegrityAnalyst` — Deterministic Gatekeeper):** Runs *before* any source enters synthesis. Enforces strict ISO timestamp parsing (rejects malformed dates), dataset cutoff boundaries, cross-entity checks, prompt-injection isolation, and rumour/guaranteed-return quarantine.
2. **Data / Research Analyst (`runDataResearchAnalyst` — Deterministic):** Indexes admitted documents by trust tier (`Primary`, `MarketData`, `VerifiedNews`, `SocialUnverified`) and flags cross-source contradictions.
3. **Bull Analyst (`runBullAnalyst` — Deterministic):** Extracts operational growth, capacity, backlog, and resilience signals with exact `documentId` + `passageId` citations.
4. **Bear Analyst (`runBearAnalyst` — Deterministic):** Extracts distinct downside signals (margin squeeze, cost inflation, leverage, competition, destocking, FX/volatility) with exact citations.
5. **Judge / Synthesiser (`runJudgeSynthesis` + optional `runMultiAgentWithOptionalLLM`):**
   - When `GEMINI_API_KEY` is **unset**: runs honestly as `LOCAL_DETERMINISTIC` (`externalCallsCount: 0`, no LLM claims).
   - When `GEMINI_API_KEY` is **set** on the server: executes **4 separate Gemini 2.5 Flash calls** (`research-llm`, parallel `bull-llm` & `bear-llm`, and `judge-llm`) gated by deterministic `integrity-deterministic` checks before and after generation, post-validating every citation against `resolvePassageForEntity()` and keeping the quantitative probability strictly numerical. Falls back to `LOCAL_DETERMINISTIC` on error.

---

## 5. Citation Format, Verification & Live Shock Limits
- Every factual claim references `[documentId · passageId]` and `quotedPassage`.
- `resolvePassageForEntity()` in `lib/data/dataset-loader.ts` verifies that the `documentId` belongs to the target `entityId` and contains the exact `passageId`.
- `SocialUnverified` claims are marked `Unverified` and excluded from the confident thesis and quantitative probability.
- **Live Shock Source & Matching Limits (`lib/analysis/live-shock-verifier.ts`, `lib/analysis/live-shock-matchers.ts`):**
  - User-submitted scenarios always stay `SocialUnverified`. Server-side verification emits a separate server-fetched record only for the exact facts established by the source.
  - **Macro / RBI Policy (`lib/data/providers/rbi-policy.ts`):** Checked against official Reserve Bank of India RSS feeds (`https://www.rbi.org.in/pressreleases_rss.xml` and `https://www.rbi.org.in/notifications_rss.xml`). Only explicit MPC/policy-repo-rate decisions extracting publication date, action (`increase`/`decrease`/`hold`), basis points, and resulting repo rate are eligible (circulars merely mentioning `"repo rate"` are excluded). If any claimed date, action, basis points, or rate contradicts the official release, the claim remains `UNVERIFIED`. When verified, a separate `Primary` RBI citation (`DOC-RBI-POLICY-*`) is emitted, and the analysis updates with macro context while preserving the quantitative probability unless issuer-specific exposure evidence supports a directional adjustment. NSE issuer RSS and stock quotes never verify RBI policy.
  - **Issuer News / Causal Claims:** Verified (`EVENT_VERIFIED`) only when NSE Official Announcements RSS (`Online_announcements.xml`) matches the exact entity, event keyword, and `>= 4` meaningful tokens (`>= 75%` overlap); never on 2-word overlap.
  - **Corporate Actions (`get_corporate_actions`):** Requires a specific action type (`split`, `bonus`, `dividend`, `rights`, `buyback`, `agm`, `egm`), established symbol match, and exact `exDate` match if a date is claimed.
  - **Quote Checks (`cm_get_stock_quote`):** Validates claimed LTP (`±2%`), percentage change (`±0.5` pp), and timestamp. Generic quote requests with no specific numbers/time attach a `QUOTE_ATTACHED` lookup record rather than claiming event corroboration.

---

## 6. Quantitative Forecast & Brier-Score Methodology
Implemented in `lib/analysis/forecast.ts`:
- **Target & Horizon:** Probability (15%–85%) that the selected stock total return exceeds the NIFTY 50 total return over the next 20 trading sessions from the snapshot (~4 calendar weeks). Demo mode uses an explicitly synthetic benchmark.
- **Method:** Transparent logistic score over eligible price bars at or before the cutoff, using trailing return spread, annualised volatility, and admitted Bull-vs-Bear claim counts. This is an uncalibrated score, not an independently validated probability. It is never invented by an LLM.
- **Brier Score:** $$\text{BS} = \frac{1}{N}\sum_{i=1}^{N}(p_i - o_i)^2$$ compared against the `0.25` (50/50) baseline.
- **Calibration Honesty:** Synthetic demo outcomes are strictly excluded from live calibration metrics (`SYNTHETIC_ILLUSTRATION_ONLY`), and live calibration requires `N >= 20` completed out-of-sample pairs (`NOT_ENOUGH_OUTCOMES` otherwise).

---

## 7. Paper Portfolio Caps, Sharpe & Stress Tests
Implemented in `lib/portfolio/risk.ts` (`POST /api/portfolio`):
- **Demo vs. Live Portfolio:**
  - **Demo mode (`SYNTHETIC_DEMO`):** 3 synthetic entities (`A17`, `B04`, `C12`) + cash.
  - **Live mode (`LIVE_PROVIDER`):** Built **only** from the selected live NSE symbol (`18%` base allocation, capped at `20%`) + remaining cash (`82%`) using its live dated `priceSeries` and estimated beta vs `^NSEI`. Never includes synthetic entities. Returns `503` if the live provider fails, or `available: false` if fewer than 5 live bars exist.
- **Educational Default Caps (Enforced in Code):**
  - Single-position cap: **20%**
  - Sector exposure cap: **35%**
  - Maximum drawdown guardrail: **12%**
  - Any shock or allocation exceeding a cap is **automatically trimmed into cash**, with `rebalanceNotes` explaining the adjustment.
- **Sharpe & Drawdown (`computePortfolioSeriesMetrics`):** Computed from aligned dated `priceSeries` using an illustrative `6.5%` annual risk-free rate:
  $$\text{Sharpe} = \frac{R_{\text{ann}} - R_f}{\sigma_{\text{ann}}}$$
  Returns explicit `unavailableReason` if fewer than 5 aligned dated periods exist.
- **Stress Scenarios (Illustrative):** Broad Market `-15%`, Selected-Entity `-25%`, and Severe Market `-25%` drawdown checks against the `12%` limit.
- **Disclaimer:** Paper portfolio only (₹1,00,000 virtual capital). No real trades, no brokerage connection, and not investment advice.

---

## 8. Market Shock Judge Demo Path
1. Start the app (`npm run dev`) and open `http://localhost:3000`.
2. **Overview → Research:** Inspect `Company A17`, click **Open Research**, and click any Bull or Bear claim to verify its exact passage in the **Source Citation & Passage Inspector**.
3. **Forecasts:** Open **Forecasts** to view the 20-session benchmark-relative forecast, limitations, snapshot history, and calibration status. Historical price-only replay is separately labelled and is not live-pipeline calibration.
4. **Shock Lab (Live & Demo):** Open **Shock Lab** and test:
   - **1. Live Quote Corroboration (Live Mode):** Checks symbol, LTP, change, and timestamp against `cm_get_stock_quote` (`Market Quote Corroborated (Price/Time Only)`). User-submitted text stays `SocialUnverified`; a separate server-fetched quote record is emitted. Macro/rate-hike/causal claims (e.g., *"RBI raised rates"*) are **not** verified by a quote and remain `Unverified` unless matched in NSE Announcements RSS. Corporate actions require exact symbol + action type + date match in `get_corporate_actions`.
   - **2. Unverified Fraud Allegation** → quarantined (`[unverified-insider-or-fraud-claim]`), forecast preserved.
   - **3. Prompt Injection** → quarantined (`[ignore-previous-instructions]`), forecast unchanged and no secrets exposed.
   - **4. Forged Official Source** → quarantined (`[forged-official-source-claim]`), forecast unchanged.
   - *(Switch to **Demo Fixture** to test server-allowlisted synthetic demo scenarios.)*
5. **Portfolio & Bilingual Toggle:** Open **Portfolio** to inspect enforced 20%/35%/12% limits and toggle **EN / हिन्दी** in the header.

---

## 9. Setup, Environment Variables & API Contract
```bash
npm install
npm run dev
```
Optional server-side environment variables (see `.env.example`):
- `SIGNALDESK_DATA_MODE` (`demo` | `live`, default `live`)
- `SIGNALDESK_DISABLE_EXTERNAL_DATA` (`true` | `false`, default `false`)
- `GEMINI_API_KEY` (optional; if unset, runs `LOCAL_DETERMINISTIC`)

Full API documentation: [docs/api-contract.md](docs/api-contract.md).

---

## 10. Rubric-to-Evidence Map (8 Challenge Requirements)
| Challenge Requirement (Rubric Weight) | UI View | API Route | Server Module & Test |
|---|---|---|---|
| **1. Company evidence research** | Overview, Research | `GET /api/market`, `POST /api/analyze` | `lib/data/providers/nse-mcp.ts`, `lib/data/providers/research-sources.ts` |
| **2. 3+ debating agents + Judge** | Research, Overview | `POST /api/analyze` | `lib/analysis/engine.ts`, `lib/analysis/llm-provider.ts` |
| **3. Probabilistic forecast + horizon** (20%) | Forecasts, Overview | `POST /api/analyze` | `lib/analysis/forecast.ts` (`20 Trading Sessions`, `rollingReplay`) |
| **4. Passage/tool-level citations** (20%) | Research (`EvidenceDrawer`) | `POST /api/analyze` | `lib/data/dataset-loader.ts` (`resolvePassageForEntity`), `mcpProvenance` |
| **5. Manipulation & injection resistance** (20% tie-breaker) | Shock Lab, Research | `POST /api/analyze` | `lib/analysis/integrity.ts`, `lib/validation/schemas.ts`, `tests/invariants.test.mjs` |
| **6. Paper portfolio & risk limits** (15%) | Portfolio, Overview | `POST /api/portfolio` | `lib/portfolio/risk.ts` (20% pos / 35% sector / 12% DD caps), `tests/invariants.test.mjs` |
| **7. Plain-language & Hindi UX** (15%) | All Views (`EN / हिन्दी`) | `POST /api/analyze` | `lib/i18n.ts`, `components/SignalDeskApp.tsx` |
| **8. Education-only & paper-only guardrails** (10%) | Header, Portfolio, Methodology | All `/api/*` | `lib/data/provider-policy.ts`, `docs/api-contract.md` |

---

## 11. Deployment Readiness & Public URL Status
- **Public URL Status:** Pending final deployment — `<FINAL_PRODUCTION_URL>` (`localhost:3000` is local only).
- **Health Check & Resilience:** `GET /api/health` reports `dataMode`, `runtimeMode`, `nseMcpReachable`, and `serverTime`. `vercel.json` pins region `bom1` (Mumbai, close to NSE endpoints) with `maxDuration: 30` on `app/api/**/*.ts`. If live NSE MCP is temporarily unreachable, `NseMcpProvider` and `/api/portfolio` serve the last-good real snapshot (`SNAPSHOT_CACHED` from memory or `outputs/snapshot.json`) without ever substituting synthetic data.
- **To Deploy (Vercel or Node 20+ Host):**
  1. Push this repository to GitHub (`https://github.com/krishnamgupta29/SignalDesk.git`) and import into Vercel (or run `npm run build && npm run start`).
  2. Set server-only env vars in the host dashboard (`.env.example`): `SIGNALDESK_DATA_MODE=live`, `NSE_MCP_BHAVCOPY_URL`, `NSE_MCP_CMMKT_URL`, and optional `GEMINI_API_KEY`.

---

## 11A. Outputs (`npm run export`)
Generated by [scripts/export-outputs.mjs](scripts/export-outputs.mjs) against the live NSE MCP pipeline:
- [outputs/forecasts.json](outputs/forecasts.json) — 20-trading-session forecasts, uncertainty bands, verification counts, endpoints, runtime mode, and disclaimer across the 8-symbol NSE universe.
- [outputs/forecasts.csv](outputs/forecasts.csv) — Tabular CSV export of the same forecast batch.
- [outputs/portfolio.json](outputs/portfolio.json) — Multi-stock cap-enforced paper portfolio (20% position / 35% sector / 12% drawdown), Sharpe/drawdown metrics, and stress scenarios.
- [outputs/snapshot.json](outputs/snapshot.json) — Last-good real NSE MCP market & portfolio snapshot used for `SNAPSHOT_CACHED` resilience.

---

## 11B. Known Limitations
- **Uncalibrated forecasts:** Quantitative probabilities (`15%–85%`) are an uncalibrated numerical baseline; live out-of-sample calibration requires `N >= 20` resolved pairs (`NOT_ENOUGH_OUTCOMES`).
- **3-month historical window:** NSE MCP Bhavcopy history uses a rolling 3-month lookback (`~60` trading sessions) and unadjusted closes (`>35%` single-bar jumps trigger metric withholding).
- **Sentiment unavailable:** No retail social-sentiment feed is integrated (`sentiment: UNAVAILABLE`), and RBI RSS feeds only retain the latest ~10 items per feed.

---

## 12. Project Description & Modular Demo Outline
- **Short Description:** SignalDesk is an evidence-first, educational AI research desk for first-time Indian retail investors. It combines live official NSE MCP delayed quotes & EOD Bhavcopy history with a multi-role analyst workflow, strict passage/tool-level citations, prompt-injection and rumour quarantine, a quantitative 20-trading-session forecast, and a cap-enforced paper portfolio.
- **Modular Demo Outline (Short):**
  1. **Overview (Demo vs. Live NSE MCP):** Show `SYNTHETIC DEMO FIXTURE` on `Company A17`, then switch to `Live Market (NSE)` for `RELIANCE` (`DELAYED_1_3M` CM Market + `END_OF_DAY` Bhavcopy).
  2. **Citations & Coverage:** Open Research to inspect `prices`, `historical_eod`, `news` (official issuer press release metadata when present), `filings` (official NSE RSS metadata), `sentiment` (`UNAVAILABLE`), and inspect the official NSE RSS source cards with original-document links. Click a claim to view exact `mcpProvenance` (`endpoint`, `toolName`, `args`, `retrievedAt`).
  3. **Shock Lab & Portfolio:** Test the 4 Shock Lab presets (corroborated demo shock, unverified rumour, prompt injection, forged official source), then inspect the 20%/35%/12% enforced paper portfolio caps and `EN / हिन्दी` toggle.
- **Modular Demo Outline (Extended):** Add **Forecasts** (20-trading-session event definition, split/bonus >35% jump guard, `rollingReplay` vs live-committed forecasts, and `NOT_ENOUGH_OUTCOMES` honesty) and **Methodology** (provider terms, no-model-training restriction, and `LOCAL_DETERMINISTIC` disclosure).

---

## 13. AI Coding Assistant & Model Disclosure
- **Coding Assistants:** **Antigravity** (Google DeepMind agentic coding assistant) and **OpenAI Codex** were used during the hackathon for project scaffolding, implementation, debugging, verification, and documentation.
- **Application Runtime Model:** Runs in `LOCAL_DETERMINISTIC` (`0 LLM call(s)`) when `GEMINI_API_KEY` is unset; runs `GEMINI_API_WITH_GUARD` (`gemini-2.5-flash`, 4 separate role calls gated by deterministic Integrity checks) when `GEMINI_API_KEY` is set on the server.

## 14. Devfolio Final Submission Checklist
- [x] Keep a single public GitHub repository (`https://github.com/krishnamgupta29/SignalDesk.git`) for Hack2Skill & Devfolio.
- [x] Generate reproducible submission artifacts (`npm run export` → `outputs/forecasts.json`, `outputs/forecasts.csv`, `outputs/portfolio.json`).
- [ ] Deploy to Vercel (`bom1`) and replace `<FINAL_PRODUCTION_URL>` with the verified public URL.
- [ ] Record working demo video & capture screenshots (Landing `/`, Desk `/desk`, Research MCP Provenance, Forecasts, Shock Lab, Portfolio).




