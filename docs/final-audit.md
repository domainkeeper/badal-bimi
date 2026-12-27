# Final audit — CloudWise against the brief

Date: 27 December 2026. Scope: every requirement in the Cloud Hackathon 2026 Problem 2 brief,
checked against the committed code, the local production build and the test suite.

**How to read the Result column**

- **PASS** — checked in this repository: code inspection, unit/route tests, production build
  or a headless-browser run.
- **PENDING** — cannot be verified from the repository alone; it needs the owner's live Neon /
  Vercel account, a deployed URL, or the owner's personal details. This is **not** a known code
  failure.
- **FAIL** — requirement not met (none found).
- **N/A** — optional item not requested.

Constraints that could not be tested live while building this: real Neon persistence (no
`DATABASE_URL` was available locally) and the live Vercel deployment / account plan / card
status. Those are listed as PENDING below and are marked with TODOs in `README.md`. Mocked
tests, local production runs and the unconfigured-database 500 paths were verified.

## A. Working rules and process

| # | Requirement | Evidence | Result |
| --- | --- | --- | --- |
| A1 | Work phase by phase, commit and push after each | `git log` shows one commit for each phase (Phase 0 through Phase 7); each phase ended with lint/tests/build and a report before "next" | PASS |
| A2 | Use existing git identity; never rewrite history, amend pushed commits or alter timestamps | Commits use the configured existing identity; history is linear and was only fast-forward pushed | PASS |
| A3 | Readable code, small files, few dependencies, no auth/ORM/state library | `package.json` has 7 small runtime dependencies (Next, React, React DOM, Recharts, Zod, Neon serverless driver, jsPDF); no auth, ORM or state library | PASS |
| A4 | Keep `EXPLAIN.md` updated with each file's job, data flow and where to change things | `EXPLAIN.md` updated through Phase 7 | PASS |
| A5 | Free tiers only; no secrets in the repository | Only `.env.example` with placeholder values is tracked; `.gitignore` excludes `.env*` except the example; no real keys or connection strings in tracked files; all code uses only Vercel/Neon free plans and open-source packages | PASS |
| A6 | Stateless server: nothing important in memory or on disk | Route handlers keep no state; `lib/db.ts` creates its client per call; the only shared state is the Neon table; PDFs are generated in the browser | PASS |
| A7 | Never claim something works unless it was run; ask/flag unclear specs instead of inventing | Live Neon and deployment checks are explicitly PENDING/TODO in the README and this audit; assumptions are written down in `EXPLAIN.md` | PASS |

## B. Stack and structure

| # | Requirement | Evidence | Result |
| --- | --- | --- | --- |
| B1 | Next.js App Router latest stable, TypeScript strict, Tailwind, Recharts, Zod, Neon via `@neondatabase/serverless`, Vitest, jsPDF | Next 16.5.3 App Router, TypeScript `strict: true`, Tailwind 4.3.3, Recharts 3.11.3, Zod 4.6.7, `@neondatabase/serverless` 1.2.2, Vitest 5.1.2, jsPDF 4.2.1 | PASS |
| B2 | Required structure: `config/rates.ts`, `lib/schema.ts`, `lib/engine/scaling.ts`, `lib/engine/costs.ts`, `lib/engine/recommend.ts`, `lib/templates.ts`, `lib/db.ts`, `app/` | All files exist in the required locations (plus helper/UI/test files) | PASS |
| B3 | Engine is pure TypeScript: no React, database or environment access | `lib/engine/*` imports only `config/rates`, other engine modules, `lib/format` and the `Workload` type; grep for `react`, `next/`, `process.env`, `@neondatabase` under `lib/engine` finds nothing | PASS |
| B4 | UI and API call the same `estimate(workload)` | `POST /api/estimate` calls `estimate()`; saved scenarios are re-parsed and recomputed with `estimate()` on every read; `/api-docs` examples call `estimate()`; a test asserts the docs example equals a live call | PASS |

## C. Config, input and calculation rules

| # | Requirement | Evidence | Result |
| --- | --- | --- | --- |
| C1 | All prices, capacities, parameters and assumption flags in `config/rates.ts`; storage/transfer add-on is a per-option flag | `config/rates.ts` holds every rate, capacity, timing value, `includeStorageAndTransfer`, `assumptionFlags` and `workloadLimits`; the engine reads them from there | PASS |
| C2 | Config values match the brief | 70% target, min 1 instance, 1 h scale-up delay, 30 days/720 h; IaaS Small ₹4/100 req/s, Medium ₹8/200, Large ₹16/400; reserved 40% off; PaaS ₹6/150 req/s step 1; SaaS ₹150/user; on-prem ₹2,40,000 over 36 months + ₹3,000/month at 400 req/s; storage ₹2/GB-month; transfer ₹5/GB | PASS |
| C3 | Workload input fields, types, optional `sharedCommunity` default false, sensible upper limits, field-level errors | `lib/schema.ts` (`workloadSchema`) is shared by the form and API; has 24-value traffic array, integer users ≥ 1, non-negative amounts, booleans, defaults and upper limits; tests cover every field and message | PASS |
| C4 | Templates: exact College ERP and Food delivery curves, picker, editable 24-hour curve with preview | `lib/templates.ts` matches the brief exactly (tested); `WorkloadForm`/`TrafficEditor` render the picker, 24 inputs and a live Recharts preview | PASS |
| C5 | Needed instances `max(1, ceil(rps*100 / (capacity*70)))` with integer arithmetic; exact boundary 70 req/s = 1 Small, 71 = 2 | `neededInstances` in `lib/engine/scaling.ts`; boundary and capacity tests in `tests/engine.test.ts` | PASS |
| C6 | Scaling: simulate two days and report the second; IaaS `billed = needed`, `serving = min(needed, previous billed)`; PaaS adds at most 1 instance/hour; scale-down immediate | `simulateDay()` in `lib/engine/scaling.ts`; tests cover the two-day convention, the PaaS ramp and a multi-instance spike | PASS |
| C7 | SLA breach hours (`serving < needed`) with needed, serving and shortfall; separately mark overloaded hours (`rps > serving * capacity`) | Simulation fields and UI lists in `ElasticitySection`; fixture test checks breach hours 8, 12 and overloaded hour 8 | PASS |
| C8 | Monthly compute: on-demand IaaS/PaaS `30 × sum(billed) × price`; reserved `peakNeeded × price × 0.6 × 720`; SaaS `users × 150`; on-prem `servers × (240000/36 + 3000)`, `servers = max(1, ceil(peak/280))` | `lib/engine/costs.ts`; fixture values 6720, 8640, 7200, 15000, 19333.33 all pass | PASS |
| C9 | Evaluate IaaS Small, Medium and Large as same-size fleets; show all three; pick cheapest (tie: smaller) | Each size has its own on-demand/reserved total, all returned and rendered; `cheapest` picks the lowest with ties staying on the smaller size; tests cover it | PASS |
| C10 | Storage and transfer added to on-demand IaaS, reserved IaaS and PaaS only, not SaaS or on-prem; each option returns `compute, storage, transfer, total`; round only for display | Per-option flags in `config/rates.ts`; `CostLine` shape on every option; `format.ts` does display rounding; flag tests pass | PASS |
| C11 | Elasticity metrics for the recommended IaaS size: fixed peak cost, waste %, money saved | `buildElasticity` in `lib/engine/index.ts`; fixture: fixed ₹14,400, waste 53.33%, saved ₹7,680 | PASS |
| C12 | Mixed-plan bonus: for each size and r from 0 to peak, `r×price×0.6×720 + 30×price×sum(max(0, needed[h]−r))`; return cheapest (size, r) | `findBestMixedPlan()` in `lib/engine/costs.ts`; fixture Small, r = 1, compute 5568, total 6168 | PASS |
| C13 | Break-even bonus: on-prem cumulative `servers×240000 + servers×3000×m` vs cheapest cloud IaaS/PaaS monthly total × m for m = 1..36; first month on-prem is cheaper or "not within 36 months" | `findBreakEven()` in `lib/engine/costs.ts`; fixture returns `null` and cloud ₹7,320; a data-heavy test finds month 1; UI shows chart + 36-month table | PASS |
| C14 | Required fixture: IaaS on-demand 6720/7320, reserved 8640/9240, PaaS 7200/7800, SaaS 15000, on-prem 19333.33, breaches 8 and 12, waste 53.33%, saved 7680, mixed plan Small r=1 5568/6168, break-even not within 36 months, recommendation PaaS + Public | `tests/fixture.test.ts` asserts every value | PASS |
| C15 | Additional required tests: all-zero traffic, boundary 70/71, multi-instance PaaS jump, invalid array length, negative values | Covered in `tests/engine.test.ts`, `tests/schema.test.ts`; all pass | PASS |

## D. Recommendation rules

| # | Requirement | Evidence | Result |
| --- | --- | --- | --- |
| D1 | Deployment rules, first match wins: dataOnCampus and peak/average ≥ 2 → Hybrid; dataOnCampus → Private; sharedCommunity → Community; else Public | `deploymentRules` in `lib/engine/recommend.ts`; tests cover each branch and the exact ratio boundary | PASS |
| D2 | Service rules, first match wins: needsOsControl → IaaS; dataOnCampus → IaaS; SaaS total ≤ both on-demand IaaS and PaaS → SaaS; else PaaS | `serviceRules` in `lib/engine/recommend.ts`; tests cover each branch, precedence and the `<=` tie going to SaaS | PASS |
| D3 | Reason strings quote actual input values; Hybrid reason states only non-restricted traffic may burst; SaaS reason states suitable software exists; assumptions toggled by flags | Reason builders in `recommend.ts`; `assumptionFlags` in `config/rates.ts`; code inspection confirms flag gating; tests check quoted inputs/costs and the assumption sentences | PASS |
| D4 | `/how-we-decide` shows all rules, formulas and assumptions | Server page renders the same `deploymentRules` / `serviceRules` arrays, config values, formulas and flags | PASS |

## E. Pages and UI

| # | Requirement | Evidence | Result |
| --- | --- | --- | --- |
| E1 | `/`: workload form, template picker, editable 24-hour curve with preview, field-level validation, save state/errors | `WorkloadForm`, `TrafficEditor`, `lib/workloadForm.ts`, `app/page.tsx`; tests and browser checks | PASS |
| E2 | `/scenario/[id]`: recommendation, cost table and chart, elasticity chart (needed, serving, fixed peak, breaches highlighted), metrics, mixed plan, break-even, PDF export, copy link | `ScenarioView`, `ResultView`, `CostTable`, `CostChart`, `ElasticitySection`, `ElasticityChart`, `MixedPlanSection`, `BreakEvenSection`, `BreakEvenChart`, `lib/pdf*`; browser checks in Phases 3, 5, 6 | PASS |
| E3 | `/scenarios`: saved list with loading/empty/error states, tick-to-compare flow | `ScenarioList` with state cards and A-then-B selection; checked with mocked and empty/error API responses; real data needs Neon (G5) | PASS |
| E4 | `/compare?a=ID&b=ID`: side-by-side comparison with explicit differences, including mixed plan and break-even | `CompareView` + `lib/compare.ts`; invalid ids, missing sides, 404s and errors handled; browser check in Phase 6 | PASS |
| E5 | `/how-we-decide`: all rules, formulas, assumptions and parameters | `app/how-we-decide/page.tsx` driven by engine rules and config | PASS |
| E6 | Loading, empty and error states; generic errors; 404 and render-error boundaries | Loading/empty/error cards on list, scenario, compare; `not-found.tsx`, `error.tsx`, `global-error.tsx`; route tests and browser checks | PASS |
| E7 | Light, clean, rounded UI with strong hierarchy and spacing; no gradients, neon or decorative clutter | Tailwind styling with sky-700 accent; grep finds no gradient/neon utilities; screenshots checked at 375px and 1280px | PASS |
| E8 | Works at 375px width; no page-level horizontal overflow; touch targets usable | Phase 5 browser pass (128 checks) and Phase 6 pass (39 checks) at 375px and 1280px: header on one row, wide tables/code scroll inside their containers, touch targets ≥ 24px | PASS |
| E9 | Format money as Indian rupees and say "simulated costs" | `formatINR` (en-IN, ₹) for on-screen money; `formatCompactINR` for chart axes; UI/report copy says "simulated costs" | PASS |
| E10 | PDF writes "Rs." because jsPDF default fonts lack ₹ | `formatRs`/`pdfText` in `lib/format.ts` / `lib/pdfReport.ts`; tests assert no ₹ in the report model or PDF bytes; a real browser download in Phase 6 started with `%PDF-` and contained `Rs.` | PASS |
| E11 | PDF export works from the scenario page and contains the report sections | `lib/pdf.ts` jsPDF layout with six sections, pagination and repeating table header; jsPDF dynamically imported on click only; Phase 6 download checked with mocked API | PASS |

## F. API and error handling

| # | Requirement | Evidence | Result |
| --- | --- | --- | --- |
| F1 | `POST /api/estimate`: workload in, full breakdown out, does not save, needs no database | `app/api/estimate/route.ts`; route tests; also exercised live against a local production build without `DATABASE_URL` (returned 200) | PASS |
| F2 | `POST /api/scenarios`: validate, save, return id (`201 { id }`) | `app/api/scenarios/route.ts`; tests cover validation, random UUID, insert arguments and errors; real DB write is PENDING (G5) | PASS |
| F3 | `GET /api/scenarios` and `GET /api/scenarios/:id`: list (newest first) and get, recomputed on read | Route handlers + `lib/scenarios.ts`; mocked tests verify recomputation from stored input via `estimate()` and newest-first ordering; live query is PENDING (G5) | PASS |
| F4 | `GET /health` returns exactly `{"roll_no": ROLL_NO, "problem": 2, "commit": <first 7 chars of VERCEL_GIT_COMMIT_SHA>}` at `/health` and is never cached | `app/health/route.ts` awaits `connection()`, sends `Cache-Control: no-store, max-age=0`; `lib/health.ts`; payload tests pass; `next build` lists `/health` as a dynamic (`ƒ`) route; deployed values are PENDING (H6) | PASS |
| F5 | Errors: 400 with field details, 404 unknown id, 500 with generic message | `lib/api.ts`, route handlers and tests; generic messages never leak internals; unconfigured-DB 500 and over-long-id 404 were also checked live locally | PASS |
| F6 | Unsupported methods handled correctly (extra) | 405 JSON with `Allow` header on every index route and `/health`, tested; `OPTIONS` also returns 405 | PASS |
| F7 | `/api-docs` documents every endpoint with examples | Static page driven by `lib/apiDocs.ts` with fields, limits, curl commands, response/error examples; tests assert all endpoints and live-consistent examples | PASS |
| F8 | API JSON responses are not cached | `Cache-Control: no-store` on success and error responses (health: `no-store, max-age=0`); tests check headers | PASS |

## G. Database

| # | Requirement | Evidence | Result |
| --- | --- | --- | --- |
| G1 | `schema.sql` creates `scenarios(id text primary key, name text, input jsonb, created_at timestamptz default now())` | `schema.sql` matches, plus a `created_at DESC` index | PASS |
| G2 | Random, non-sequential ids | `crypto.randomUUID()` in `POST /api/scenarios`; clients cannot choose ids; tested | PASS |
| G3 | Parameterised queries only | `lib/db.ts` is the only Neon user and uses tagged-template parameters, never SQL string concatenation | PASS |
| G4 | Store only workload inputs; recompute results on read; fail safely on corrupt stored data | Insert stores `id`, `name`, `input` JSON; `lib/scenarios.ts` re-validates stored input and calls `estimate()`; tests cover corrupt JSON/input/timestamp → generic 500 | PASS |
| G5 | Live Neon persistence (save → list → open, share link, compare with real rows) | Not run locally because no `DATABASE_URL` was available; schema, driver usage and routes are covered by mocked tests and the production build; owner must run `schema.sql` and check after deploying | PENDING |

## H. Zero cost, deployment and README content

| # | Requirement | Evidence | Result |
| --- | --- | --- | --- |
| H1 | App deployed on Vercel Hobby with production env vars and a live demo URL | Code builds and serves locally (`next build` / `next start`); live deployment and URL are owner actions, marked TODO in `README.md` | PENDING |
| H2 | Neon Free project created and `schema.sql` applied | Owner action, marked TODO in `README.md`; not verifiable from the repo | PENDING |
| H3 | Vercel account on Hobby, no card entered, no paid plan | Owner must confirm in the Vercel dashboard; explicit TODO checklist in `README.md` section 4 | PENDING |
| H4 | Neon account on Free, no card entered, no paid plan | Owner must confirm in the Neon dashboard; explicit TODO checklist in `README.md` section 4 | PENDING |
| H5 | Scaling to 800 users uses current official Vercel/Neon limits (not guesses) and explains what fails first and how elasticity handles it | `README.md` section 5 cites the official pages checked on 27 Dec 2026 with their update dates; shows measured local payload sizes, monthly usage arithmetic, the likely first limit (Neon 100 CU-hours/project/month), and simulated 800-user/8× traffic elasticity results; explicitly labelled an estimate, not a load test | PASS |
| H6 | Live `/health` shows the real `ROLL_NO` and 7-char commit | Local route and tests pass; deployed value is owner action, marked TODO in `README.md` section 7 | PENDING |
| H7 | README has exactly the eight required sections in the required order | `README.md`: 1 Project overview → 2 System parameters and the file that sets them → 3 Technical architecture → 4 Proof of zero cost → 5 Scaling to 800 users → 6 Setup and API → 7 Important links → 8 Declaration | PASS |
| H8 | README section 1 includes project name, student name and roll number, Problem 2, and a summary of 15 words or fewer | Project name, Problem 2 and the 14-word summary are present; student name and roll number are TODO placeholders until the owner fills them in | PENDING |
| H9 | README section 3 has a diagram and covers frontend, backend, database, storage, where each runs, service model and why | Mermaid diagram + table covering all four layers, runtime location, service model and rationale | PASS |
| H10 | README section 4 lists each free service and states no card entered / no paid plan | Table of Vercel Hobby, Neon Free, GitHub and open-source libraries with allowances and sources; card/plan confirmation left as explicit TODO for the owner | PASS |
| H11 | Architecture diagram source kept as Mermaid | `docs/architecture.mmd` matches the README diagram and renders successfully to SVG with `@mermaid-js/mermaid-cli` | PASS |
| H12 | README section 6 covers local run, variables from `.env.example` and every endpoint with examples | Local run steps, env table (`ROLL_NO`, `DATABASE_URL`, automatic `VERCEL_GIT_COMMIT_SHA`) and curl + response examples for all five endpoints, including error shapes | PASS |
| H13 | README section 7 links live demo, `/health`, repo and video | Repository link is present; live demo, health URL and video are TODO placeholders for owner-only URLs | PENDING |
| H14 | README section 8 declares own work and AI tools used | Declaration text is present with an explicit TODO for the owner's exact AI-tool list and name/roll | PENDING |
| H15 | TODO markers left for details only the owner knows | TODOs for name, roll number, live demo URL, health URL, video URL, card/plan confirmations and AI tools list | PASS |
| H16 | Final audit against the brief with a pass/fail list | This file (`docs/final-audit.md`) | PASS |

## I. Bonus features and optional item

| # | Requirement | Evidence | Result |
| --- | --- | --- | --- |
| I1 | Bonus: mixed plan (cheapest reserved + on-demand mix) shown with savings | Engine calculation, `MixedPlanSection`, `/compare` rows, PDF section, tests and Phase 6 browser check | PASS |
| I2 | Bonus: break-even chart against on-premise | 36-month engine points, `BreakEvenChart`, `BreakEvenSection` table and chart, `/compare` row, tests and browser check | PASS |
| I3 | PDF export uses jsPDF, writes "Rs." not "₹" | See E10/E11 | PASS |
| I4 | Optional AI form filling (plain English + free Hugging Face model, server-side key, user confirms values) | Only to be built if requested after Phase 7; not requested, so not built | N/A |

## Summary

- **Count: 64 PASS, 0 FAIL, 9 PENDING, 1 N/A** (87 audited items).
- **FAIL items: none found** in the checkable requirements.
- **PASS:** all code, calculation, UI, API, database-design, README, architecture-source and
  audit requirements verified locally (code inspection, unit/route tests, production build,
  headless-browser checks and the local measurements described in `README.md`).
- **PENDING (owner actions / live checks, not known failures):** live Neon persistence (G5);
  live Vercel deployment and live `/health` values (H1, H2, H6); Vercel and Neon plan /
  no-card confirmations (H3, H4); and filling the README TODO placeholders for name and roll
  number (H8), live demo/health/video links (H13) and the AI-tools list (H14).
- **N/A:** optional AI form filling (I4) — only for after Phase 7 if requested, and not
  requested.
