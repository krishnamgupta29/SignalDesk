# SignalDesk API Contract

All endpoints run server-side in Next.js App Router (`app/api/*`). No API keys or provider tokens are ever returned to the browser.

---

## 1. `POST /api/analyze`

Runs the 5-role analysis pipeline (**Integrity Analyst**, **Data/Research Analyst**, **Bull Analyst**, **Bear Analyst**, **Judge/Synthesiser**) plus a quantitative forecast for stock total return outperforming NIFTY 50 total return over the next 20 trading sessions (~4 calendar weeks).

### Request Body (JSON, max `65,536` bytes)
```json
{
  "entityId": "A17",
  "mode": "demo",
  "language": "en",
  "extraDocs": [
    {
      "documentId": "DOC-FEED-1733749000",
      "entityId": "A17",
      "sourceType": "Filing",
      "trustTier": "Primary",
      "timestamp": "2026-09-29T10:00:00+05:30",
      "title": "Q3 Contract Filing",
      "origin": "Judge-provided scenario",
      "passages": [
        {
          "id": "P1",
          "label": "Judge Feed Passage",
          "text": "Confirmed capacity expansion..."
        }
      ]
    }
  ],
  "previousHistory": []
}
```

### Validation Rules (`lib/validation/schemas.ts`)
- `entityId`: required, matches `/^[A-Z0-9._-]{1,20}$/`.
- `mode`: optional (`"demo"` | `"live"`, default `"live"` per organizer clarification). Live mode **never** falls back to synthetic data.
- `extraDocs`: optional array, max `10` documents; each `entityId` must match target `entityId`; `documentId` must be unique and cannot spoof `DOC-(A17|B04|C12)-*`; `timestamp` must be a valid ISO date (not future-dated beyond `+5m` clock skew); `passages` `1..10`, `1..4000` chars each. Client-supplied `trustTier` is ignored for custom inputs (`SocialUnverified` by default). In `mode: "live"`, `verifyLiveShockAgainstNseMcp()` never upgrades user text itself:
  - **Macro/RBI policy claims:** verified (`EVENT_VERIFIED`) only against official RBI RSS feeds (`https://www.rbi.org.in/pressreleases_rss.xml`, `https://www.rbi.org.in/notifications_rss.xml`) when an explicit MPC/policy-repo-rate decision matches publication date, action (`increase`/`decrease`/`hold`), basis points, and resulting repo rate (circulars merely mentioning `"repo rate"` are excluded). Emits a separate `Primary` `DOC-RBI-POLICY-*` citation and updates analysis with macro context without inventing a directional probability shift when company exposure evidence is insufficient. Contradictions remain `Unverified`. NSE issuer RSS and stock quotes never verify RBI decisions.
  - **Issuer news/causal claims:** verified (`EVENT_VERIFIED`) only when `Online_announcements.xml` matches exact `entityId`, any causal/event keyword, and `>= 4` meaningful domain tokens (`>= 75%` overlap); never on 2-word overlap.
  - **Corporate-action claims:** verified (`EVENT_VERIFIED`) only when `get_corporate_actions` establishes matching symbol, a specific claimed action type (`split`, `bonus`, `dividend`, `rights`, `buyback`, `agm`, `egm` — never generic `"corporate action"`), and exact `exDate` if a date is claimed.
  - **Quote checks:** `cm_get_stock_quote` validates each claimed LTP (`±2%`), percentage change (`±0.5` pp), and timestamp (`YYYY-MM-DD`/`HH:MM`). Mismatches return `UNVERIFIED`; matching specific facts emit a separate `QUOTE_CORROBORATED` (`DOC-CORROBORATED-QUOTE-*`) record; generic lookups with no specific numbers/timestamps emit `QUOTE_ATTACHED` (`DOC-ATTACHED-QUOTE-*`, lookup only). Prior `rollingReplay` and snapshots remain unchanged.
- Client-supplied `trustTier` is never trusted: ordinary user/judge inputs are normalized to `SocialUnverified` and cannot become forecast evidence by selecting `Primary` or `VerifiedNews`.
- The optional `demoScenarioId` is accepted only in `mode: "demo"` and only for fixed server-owned fixtures (`corroborated-contract-v1`, `rumour-hype-v1`, `prompt-injection-v1`). The server replaces title, source tier, origin, and passage with the canonical synthetic fixture. Editing a preset clears its ID.

### Response (`200 OK`)
Returns `AnalysisResult`:
- `entityId`, `datasetMode` (`"SYNTHETIC_DEMO"` | `"ORGANISER_FROZEN"` | `"LIVE_PROVIDER"`), `datasetCutoff`, `engineMode` (`"LOCAL_DETERMINISTIC"` | `"GEMINI_API_WITH_GUARD"`), `modelName`, `generatedAt`
- `agentExecution`: `{ mode, modelName, rolesExecuted, externalCallsCount, estimatedCostUsd, fallbackReason? }`
- sourceCoverage: items use category prices, historical_eod, news, filings, or sentiment, with status, providerName, and detail.
- `thesis`, `thesisHi`, `plainSummary`, `plainSummaryHi`, `unresolvedQuestions`
- `claims`: `StructuredClaim[]` (`Verified` | `Unverified` | `Quarantined`)
- `integrityFindings`: `IntegrityFinding[]`
- `forecast`: `ForecastSnapshot` (`probabilityPct`, `uncertaintyBandPct`, `evidenceStrength`, `triggerLabel`, `whyItChanged`, `methodNote`, `calibrationStatus`)
- `forecastHistory`: `ForecastSnapshot[]`
- brierSummary is a BrierSummaryDTO; rollingReplay is a price-only historical replay and not full live-pipeline calibration.

---

## 2. `GET /api/market?entityId=<SYMBOL>&mode=<demo|live>&provider=<nse_mcp|yahoo|upstox>`

Fetches a normalized market record (`NormalizedMarketRecord`).

- **Demo mode (`mode=demo`)**: Returns `SyntheticDemoProvider` (`dataDelayStatus: "SYNTHETIC_FIXTURE"`).
- **Live mode (`mode=live`)**:
- `provider=nse_mcp`: calls the documented NSE no-auth Streamable HTTP endpoints from the server. A successful response includes a `DELAYED_1_3M` quote and `END_OF_DAY` `historical_eod` coverage. Corporate actions and freshness are reported separately. Invalid/unavailable symbols return `503` without demo fallback.
  - The UI offers only `nse_mcp`; legacy/direct `provider=yahoo` and `provider=upstox` requests return `503` with `providerStatus: "DISABLED_BY_POLICY"` and never fall back to another source.
- **Error (`400` / `503`)**: Returns `NormalizedMarketRecord` with `providerStatus !== "OK"` and explicit `errorMessage`. Never falls back to synthetic data.

---

## 3. `POST /api/portfolio`

Returns the cap-enforced paper portfolio, dated Sharpe/drawdown metrics, and stress scenarios.

### Request Body
```json
{
  "selectedEntityId": "A17",
  "mode": "demo",
  "provider": "yahoo",
  "shockAdjustmentPct": 5
}
```

### Response (`200 OK`)
- `portfolioMode`: `"SYNTHETIC_DEMO"` | `"LIVE_PROVIDER"` (in `live` mode, uses ONLY the selected live symbol + cash; never includes synthetic entities A17/B04/C12)
- `providerName`, `paperCapitalInr`
- `policy`: `{ maxSinglePositionPct: 20, maxSectorExposurePct: 35, maxDrawdownLimitPct: 12, riskFreeRateAnnualPct: 6.5, isEducationalDefault: true }`
- `positions`, `cashPct`, `cashInr`, `sectorExposures`
- `rebalanceNotes`: explains any automatic trimming when a shock would exceed 20% position or 35% sector caps.
- `measuredSeriesMetrics`: `{ available, periodsCount, portfolioReturnPct, benchmarkReturnPct, annualisedVolatilityPct, sharpeRatio, maxDrawdownPct, formulaNote, unavailableReason? }`
- `stressScenarios`: 3 scenarios with `breachesDrawdownLimit`.

---

## Error Format
All endpoints return typed JSON errors without stack traces or secrets:
```json
{
  "error": {
    "code": "INVALID_TIMESTAMP",
    "message": "Invalid ISO timestamp on document DOC-1."
  }
}
```

## Forecast and historical replay semantics

- Forecast event: selected stock total return exceeds NIFTY 50 total return over the next 20 trading sessions from the snapshot; demo mode uses a synthetic benchmark.
- Live forecast probability is a transparent, uncalibrated logistic score. No empirical calibration claim is made while genuine resolved forecast outcomes are unavailable.
- rollingReplay is a separate price-only historical rolling-origin replay. Each feature uses only bars available at that cutoff. It is not a replay of archived live multi-agent forecasts and must not be described as calibration of the complete research pipeline.
- A historical Brier score is shown only when at least 20 eligible replay windows exist; the UI labels the result HISTORICAL_REPLAY_ONLY. Live committed forecast/outcome calibration remains NOT_ENOUGH_OUTCOMES until genuine resolved pairs exist.
- Portfolio Sharpe/drawdown metrics are withheld when a held entity has a suspected unadjusted >35% one-period price discontinuity.
- Live analysis reads the publicly listed NSE Online Announcements RSS feed server-side (`https://archives.nseindia.com/content/RSS/Online_announcements.xml`). Symbol-matched official exchange filing metadata is exposed as cited `Filing` documents; press-release entries are exposed as `News` metadata. Original NSE document URLs are linked, but PDF bodies are not scraped. The feed is bounded to a 7-second request, 1 MB response, and five-minute cache.
- Filings coverage is `OK` when the feed is reachable, even if no matching item is in the returned feed window. News is `OK` only when a matching issuer press-release item exists. Independent journalism and sentiment remain `UNAVAILABLE`; synthetic demo fixtures remain isolated from live mode.



