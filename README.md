# CloudWise (badal-bimi)

## 1. Project overview

- **Project name:** CloudWise (`badal-bimi`)
- **Student name:** TODO: your full name
- **Roll number:** TODO: your roll number
- **Problem:** Cloud Hackathon 2026, Problem 2
- **Summary (14 words):** CloudWise recommends how to run your startup's workload on ABES Cloud with simulated costs.

CloudWise is a Next.js web app for a startup deciding how to run its workload on the
fictional **ABES Cloud**. The user describes a workload (users, 24 hourly traffic values,
storage, data transfer out and three requirement flags) and CloudWise:

- recommends a **service model** (IaaS, PaaS or SaaS) and a **deployment model**
  (Hybrid, Private, Community or Public), with reasons that quote the actual inputs;
- shows simulated monthly costs for on-demand IaaS, reserved IaaS, PaaS, SaaS and
  on-premise, plus an elasticity simulator for the recommended IaaS size;
- saves scenarios, gives each a share link, and compares two saved scenarios side by side;
- adds bonus outputs: the cheapest mixed reserved + on-demand plan, a 36-month break-even
  chart against on-premise, and a PDF export generated in the browser.

Every ABES Cloud price is fictional and **every cost shown is a simulated cost**, not a real
quote. The UI and API use the same pure function, `estimate(workload)`. For a file-by-file
explanation and a viva walkthrough, see [`EXPLAIN.md`](EXPLAIN.md); the diagram source is
[`docs/architecture.mmd`](docs/architecture.mmd).

## 2. System parameters and the file that sets them

Every price, capacity, timing parameter, add-on flag, assumption flag and input limit lives
in **[`config/rates.ts`](config/rates.ts)**. Nothing else hard-codes a rate, so changing a
number there updates the engine, the UI, `/how-we-decide` and `/api-docs`; tests assert the
brief's expected numbers, so update those expectations too if you change a rate.

| Parameter | Value | Config name |
| --- | --- | --- |
| Target utilisation | 70% of capacity | `targetUtilisationPercent = 70` |
| Minimum instances | 1 in every hour (also for zero traffic) | `minInstances = 1` |
| Scale-up delay | 1 hour (billed when requested, serves from next hour) | `scaleUpDelayHours = 1` |
| PaaS scale-up step | at most 1 new instance per hour | `paasScaleUpStep = 1` |
| Time base | 24 hourly points per day, 30 days = 720 hours per month | `hoursPerDay = 24`, `daysPerMonth = 30`, `monthHours = 720` |
| IaaS Small | 2 vCPU, 4 GB RAM, ₹4/instance-hour on-demand, 100 req/s | `iaasSizes[0]` |
| IaaS Medium | 4 vCPU, 8 GB RAM, ₹8/instance-hour on-demand, 200 req/s | `iaasSizes[1]` |
| IaaS Large | 8 vCPU, 16 GB RAM, ₹16/instance-hour on-demand, 400 req/s | `iaasSizes[2]` |
| Reserved IaaS | 40% off on-demand, billed for all 720 hours, same capacities | `reservedDiscountPercent = 40` |
| PaaS | ₹6/instance-hour, 150 req/s capacity, +1 instance per hour | `paas.pricePerHour = 6`, `paas.capacityRps = 150` |
| SaaS | ₹150/user/month, unlimited capacity | `saas.pricePerUserPerMonth = 150` |
| On-premise | equals VM Large (400 req/s); ₹2,40,000 one-time spread over 36 months + ₹3,000/month running | `onPrem` |
| Storage | ₹2/GB-month | `storagePricePerGBMonth = 2` |
| Data transfer out | ₹5/GB | `transferPricePerGB = 5` |
| Input limits | name ≤ 80 chars; users 1–10,00,000 (integer); 24 traffic values each 0–1,00,000 req/s; storage 0–10,00,000 GB; data out 0–10,00,000 GB | `workloadLimits` |

**Storage and transfer add-ons** are a per-option flag in `includeStorageAndTransfer`:

| Option | Adds storage + transfer? |
| --- | --- |
| `iaas-on-demand` | yes |
| `iaas-reserved` | yes |
| `paas` | yes |
| `saas` | no |
| `on-prem` | no |

**Assumption flags** in `assumptionFlags` (both `true`): Hybrid means only non-restricted
traffic may burst to the public cloud; SaaS assumes suitable software already exists for the
workload. A flag switches the matching assumption sentence in the recommendation reasons.

Related data files: the two starter traffic curves (College ERP and Food delivery) are in
[`lib/templates.ts`](lib/templates.ts); the recommendation rules, conditions and reason
wording are stored as data arrays in
[`lib/engine/recommend.ts`](lib/engine/recommend.ts); the shared Zod input schema is
[`lib/schema.ts`](lib/schema.ts); the SQL table definition is
[`schema.sql`](schema.sql).

## 3. Technical architecture

Source: [`docs/architecture.mmd`](docs/architecture.mmd) (same Mermaid diagram).

```mermaid
flowchart LR
  subgraph BrowserSide["Browser"]
    Page["React pages and client components<br/>form, results, comparison"]
    Chart["Recharts charts"]
    PDF["jsPDF loaded on click<br/>PDF file download"]
  end

  subgraph VercelSide["Vercel Hobby - free"]
    Edge["Edge Network and CDN<br/>static HTML, JS, CSS"]
    Fn["Vercel Functions - Node runtime<br/>route handlers in app/api and app/health"]
    Engine["estimate(workload)<br/>lib/engine - pure TypeScript"]
  end

  subgraph NeonSide["Neon Free - serverless Postgres"]
    DB[("scenarios table<br/>id, name, input jsonb, created_at")]
  end

  Page -->|"page load over HTTPS"| Edge
  Page -->|"JSON fetch: POST /api/scenarios, GET /api/scenarios/:id, GET /api/scenarios, POST /api/estimate"| Fn
  Fn --> Engine
  Fn -->|"parameterised SQL over HTTPS"| DB
  Chart --- Page
  PDF --- Page
```

| Part | What it is | Where it runs | Service model | Why |
| --- | --- | --- | --- | --- |
| **Frontend** | Next.js App Router pages, React client components, Tailwind CSS, Recharts charts, jsPDF | Static HTML/JS/CSS is served from Vercel's Edge Network/CDN; interactive code runs in the user's browser | Static hosting + CDN (Vercel Hobby) with browser-side rendering for client components | Free, fast, no server to manage; the form, charts and PDF need to run in the browser |
| **Backend / API** | Next.js route handlers: `POST /api/estimate` (runs the engine, saves nothing), `POST /api/scenarios` (validates and stores the input), `GET /api/scenarios`, `GET /api/scenarios/:id` (load, validate and recompute stored inputs), `GET /health` | Vercel Functions (serverless, Node.js runtime) | Serverless Functions / FaaS, stateless and scaled per request | No idle server, fits the free Hobby allowance, deploys with the frontend from one repository |
| **Engine** | `estimate(workload)` in `lib/engine/` | Inside the Node route handlers per request (and at build time for the `/api-docs` examples) | Pure TypeScript library, no I/O | One shared calculation for the UI/API; can be unit-tested and explained on its own |
| **Database** | Neon Postgres, one `scenarios` table | Neon Free in Neon's managed cloud, separate from Vercel, reached with `@neondatabase/serverless` over HTTPS | Serverless Postgres (autoscaling up to 2 CU, scales to zero after 5 minutes of inactivity) | Free managed Postgres with JSONB; the HTTP driver needs no connection pool in serverless functions |
| **Storage** | Saved scenario rows (`id`, `name`, `input jsonb`, `created_at`); generated PDFs | Rows live in Neon Postgres; PDFs exist only as files the browser downloads; share links live in the URL | Row storage in the database; no object/file storage service | Only the input is stored, and results are recomputed on every read, so there is no stale data and no file storage cost |

The server is **stateless**: route handlers keep nothing in memory, write nothing to local
disk, and each request creates its own database client. The only shared state is the
`scenarios` table in Neon. If `DATABASE_URL` is not set, cost estimation still works; only
saving, listing and opening saved scenarios fail with a generic 500.

Data flow in short:

1. The form validates in the browser with the shared schema and sends `POST /api/scenarios`.
2. The route handler validates again, stores only the workload input (with its name) under a
   random UUID, and returns `201 { id }`; the browser goes to `/scenario/[id]`.
3. `/scenario/[id]` calls `GET /api/scenarios/:id`. The server loads the stored input,
   validates it again, recomputes `estimate(workload)` and returns `{ id, name, createdAt, result }`.
4. `Download PDF` loads jsPDF dynamically in the browser, builds the report from that result
   and saves `cloudwise-<slug>.pdf`; no server request is made.

## 4. Proof of zero cost

CloudWise uses only free tiers. No paid service, add-on, domain or subscription is used by
this project.

| Free service | Plan | Cost | What CloudWise uses from it |
| --- | --- | --- | --- |
| [Vercel](https://vercel.com/pricing) | Hobby | $0/month (₹0) | Static hosting/CDN for pages and assets, and serverless Functions for the API routes. Hobby includes 100 GB Fast Data Transfer, 10 GB Fast Origin Transfer, 1,000,000 Function Invocations, 4 Active CPU-hours and 360 GB-hrs Provisioned Memory per month, 100 deployments/day and 300 s maximum function duration. |
| [Neon](https://neon.com/pricing) | Free | $0/month (₹0) | One serverless Postgres project for the `scenarios` table. Free includes 100 projects, 10 branches/project, 100 CU-hours/project/month, autoscaling up to 2 CU (8 GB RAM), 1 GB Postgres storage per project (20 GB across the account), 5 GB public network transfer per project/month, 5-minute scale-to-zero, 6-hour instant restore history and 1 manual snapshot. |
| [GitHub](https://github.com/domainkeeper/badal-bimi) | Free public repository | $0 | Source code and commit history. |
| Open-source libraries | — | $0 | Next.js, React, Tailwind CSS, Recharts, Zod, `@neondatabase/serverless`, jsPDF and Vitest are used under their open-source licences; no paid licence or hosted service is needed. No Vercel Blob, KV, Postgres, Edge Config, paid analytics, paid monitoring, custom domain or AI API is enabled. |

Both platforms limit usage instead of billing overage on these plans: Vercel can pause a
Hobby team that exceeds included usage (usually until 30 days have passed), and Neon
suspends compute or fails writes when a Free allowance is used up, until the next billing
period or an upgrade. Neither plan charges overage automatically on Hobby/Free.

Sources checked on 27 December 2026:

- Vercel Hobby plan: <https://vercel.com/docs/plans/hobby> (last updated 2026-11-12)
- Vercel fair use guidelines: <https://vercel.com/docs/limits/fair-use-guidelines> (last updated 2026-12-15)
- Vercel limits: <https://vercel.com/docs/limits> (last updated 2026-12-10)
- Neon plans and Free allowances: <https://neon.com/docs/introduction/plans> (last updated 2026-12-23)

**Zero-cost confirmation — TODO (account owner must verify and tick these before submitting):**

- [ ] TODO: In the Vercel dashboard, confirm the team is on the **Hobby** plan and **no payment card was entered** / no payment method is on file, with no paid add-ons and no paid domain.
- [ ] TODO: In the Neon dashboard, confirm the project is on the **Free** plan, **no payment card was entered**, no paid add-ons and no prepaid credits were purchased.
- [ ] TODO: Confirm no other paid service, subscription or custom domain is used for the demo.

The repository cannot inspect the Vercel or Neon dashboards, so these confirmations are left
as explicit TODOs for the account owner.

## 5. Scaling to 800 users

### 5.1 What runs out first on the free tiers

**Assumption used here:** "800 users" means 800 distinct visitors per day, each doing a
typical session (open `/`, submit a plan, open the saved result) — about 24,000 sessions per
30-day month. This is a paper estimate from measured payload sizes and the published free
allowances, **not a load test**. Vercel's fair use guidelines do not allow load testing
without authorization, and the live Vercel/Neon dashboards were not available while writing
this. Check the real numbers in both dashboards if the demo gets heavy traffic.

Measured locally on a production build (27 December 2026):

| Item | Measured size |
| --- | --- |
| Full page load of `/` (document, JS, CSS, other and fetch) | about 0.36 MB (356 KB) |
| Full page load of `/scenario/[id]` (mocked scenario API) | about 0.40 MB (400 KB) |
| Full page load of `/compare` (mocked API) | about 0.40 MB (404 KB) |
| `POST /api/estimate` fixture response | 17,591 bytes raw, about 1.8 KB gzipped |
| Stored workload input for the fixture | about 0.27 KB of JSON (plus row/index overhead, roughly 1 KB per saved scenario) |

Monthly usage for 24,000 sessions (≈ 3 function calls per session, two page loads, one
save and one read):

| Free allowance (source) | Allowance per month | Estimate for 800 users/day | Verdict |
| --- | --- | --- | --- |
| Vercel Fast Data Transfer | 100 GB | ≈ 24,000 × 0.78 MB ≈ 18–19 GB | About 18–20% used; would fail around ~130,000 sessions/month |
| Vercel Function Invocations | 1,000,000 | ≈ 72,000–120,000 | About 7–12% used; would fail around ~330,000 sessions/month at 3 calls each |
| Vercel Active CPU | 4 hours (14,400 CPU-seconds) | Depends on real CPU time per invocation (not measured on Vercel) | Could bind at very high usage: e.g. 120,000 calls averaging 25 ms is only 3,000 s (0.83 h), but 1,000,000 calls averaging 15 ms would use 4.2 h |
| Vercel Provisioned Memory | 360 GB-hours | e.g. 120,000 calls × 2 GB × 0.5 s ≈ 33 GB-hours (more if requests wait longer) | Large headroom |
| Neon Compute | 100 CU-hours/project | At the smallest 0.25 CU compute, 100 CU-hours = 400 active hours. If the database is kept awake 24 h/day at 0.25 CU: 180 CU-hours (allowance used up after ~16.7 days). At 12 h/day: 90 CU-hours at 0.25 CU, but 180 CU-hours if autoscaling averages 0.5 CU. At 8 h/day: 60 CU-hours | **The first limit likely to fail** when usage keeps Neon awake for most of the day or autoscaling runs above 0.25 CU |
| Neon Postgres storage | 1 GB/project | ≈ 24,000 saved rows/month × ~1 KB ≈ 24 MB/month (at 1 KB/row) | Years of headroom: roughly 42 months to fill 1 GB; even at 4 KB/row it is about 10 months |
| Neon public network transfer | 5 GB/project | Each stored input read is ~0.3 KB plus protocol overhead; 24,000 saves and reads is tens of MB | Large headroom |

**What fails first, and what happens:** under continuous daily usage the first included limit
to be reached is **Neon's 100 CU-hours per project per month** (compute). Neon's Free plan
cannot disable scale-to-zero, so short gaps let the compute sleep and save CU-hours; long
busy periods keep it awake and consume the allowance, and autoscaling toward 2 CU uses it
faster. When the allowance is exhausted, Neon suspends that project's compute until the next
billing period or an upgrade. CloudWise then returns its generic 500 error for saving,
listing and opening scenarios, and the pages show their error card with "Try again"
(`/api/estimate` and the static pages keep working because they do not use the database).
Neon storage and Vercel data transfer/invocations have much more headroom. If Neon compute
had to grow beyond the Free plan, the options are to upgrade Neon to its paid Launch plan
(not free) or reduce how long the project stays awake.

### 5.2 How elasticity handles an 800-user workload

Two kinds of elasticity are involved:

- **Platform elasticity:** Vercel Functions and Neon both scale per request without a server
  to resize. Vercel runs functions on demand (up to 300 s per request on Hobby); Neon
  autoscales up to 2 CU on Free and sleeps after 5 minutes idle. The HTTP database driver
  opens no long-lived pool, so many concurrent functions do not exhaust Postgres
  connections. The limit above is about the monthly CU-hour budget (and the 2 CU ceiling for
  truly simultaneous load), not a fixed server size.
- **Workload elasticity inside CloudWise's model:** the engine sizes the fleet from the
  hourly request rate, not from the user count (users only price SaaS). It computes the
  instances *needed* each hour (`max(1, ceil(rps × 100 / (capacity × 70)))`), then simulates
  two identical days and reports the second. A new instance is billed in the hour it is
  requested but only serves from the next hour (1-hour scale-up delay), while scale-down is
  immediate; PaaS can add at most one instance per hour. The simulator reports, hour by hour,
  needed vs serving instances, shortfall, SLA breach hours (`serving < needed`) and overloaded
  hours (`rps > serving × capacity`), plus what scaling saves compared with keeping a
  fixed peak fleet.

Two worked examples for **800 users** (all costs are simulated ABES Cloud costs):

| Workload | Recommendation | Cheapest single option | Elasticity (recommended IaaS size: Small, 100 req/s) |
| --- | --- | --- | --- |
| 800 users, traffic curve = the brief fixture (peak 300 req/s, 24-hour shape 20/200/300/50) | PaaS / Public (SaaS = 800 × ₹150 = ₹1,20,000/month is far above PaaS) | PaaS ₹7,800/month; on-demand IaaS Small ₹7,320/month total (₹6,720 compute) | Needs 1, 3 and 5 Small instances at 20, 200 and 300 req/s. Fixed at peak: ₹14,400/month compute; scaled on-demand: ₹6,720; waste 53.33%; saved ₹7,680/month. SLA breaches at hours 8 and 12 (the two jump hours, because serving follows one hour late), overloaded at hour 8 |
| 800 users and traffic grows 8× (peak 2,400 req/s, average 1,020; storage 400 GB, data out 800 GB) | PaaS / Public (SaaS still ₹1,20,000/month) | PaaS ₹25,500/month; cheapest IaaS Small on-demand ₹48,240/month | Needs 3, 23, 35 and 6 Small instances. Fixed at peak: ₹1,00,800/month compute; scaled on-demand: ₹43,440; waste 56.9%; saved ₹57,360/month. SLA breaches and overloaded hours at 8 and 12 (the step-up hours) |

What this shows for an 800-user workload: demand is met by sizing to each hour's traffic
instead of buying for the peak all month; the simulator does not hide the one-hour delay —
it marks the ramp hours as breaches/overloaded and shows their shortfall; and the mixed plan
(see below) can pre-reserve a base fleet at 40% off and burst the rest on demand. In the 8×
example, the cheapest mixed plan is 6 reserved Small instances plus on-demand burst for
**₹44,208/month total**, compared with ₹48,240 for all on-demand IaaS Small and ₹65,280 for
all-reserved IaaS Small. Every hour and cost in this section comes from the engine's
simulation, not from measured production traffic.

## 6. Setup and API

### Local run

Prerequisites: Node.js 20.9 or newer (Next.js 16 requirement; developed on Node 24) and npm.
A Neon project is needed only for saving, listing and opening scenarios.

```bash
git clone https://github.com/domainkeeper/badal-bimi.git
cd badal-bimi
npm install
cp .env.example .env.local
# Edit .env.local: set ROLL_NO and DATABASE_URL.
# In the Neon SQL editor (or with psql), run schema.sql once to create the scenarios table.
npm run dev
```

Open <http://localhost:3000>. Scripts: `npm run dev` (development server), `npm run build`
(production build), `npm run start` (serve the production build), `npm run lint`,
`npm run typecheck`, `npm test` (Vitest). Without `DATABASE_URL`, the planner and
`POST /api/estimate` still work; scenario save/list/open return the generic 500 error.

Environment variables from [`.env.example`](.env.example):

| Variable | Required | Purpose |
| --- | --- | --- |
| `ROLL_NO` | yes for `/health` | Roll number returned in `/health`; use a string. |
| `DATABASE_URL` | yes for saved scenarios | Neon Postgres connection string (pooled or direct, with `sslmode=require`). Saving, listing and opening scenarios need it; `/api/estimate`, `/health` and the pages build/run without it. |
| `VERCEL_GIT_COMMIT_SHA` | set automatically by Vercel | `/health` returns its first 7 characters as `commit`; do not add it to `.env.example` or commit it. |

On Vercel: import this repository into a Hobby team, keep the default Next.js build
settings, add `ROLL_NO` and `DATABASE_URL` under Project Settings → Environment Variables,
deploy, and run `schema.sql` against the Neon database. Vercel supplies
`VERCEL_GIT_COMMIT_SHA` automatically.

### API reference

Base URL: `https://TODO-your-live-demo.vercel.app` (locally `http://localhost:3000`). All
endpoints take and return JSON, need no authentication, and send `Cache-Control: no-store`
(`/health` sends `no-store, max-age=0`). The full field-by-field reference with live
examples is at `/api-docs` and is generated from the same schema and engine. Response
examples below show the shared fixture workload:

```bash
BASE=http://localhost:3000
BODY='{"name":"Example workload","users":100,"traffic":[20,20,20,20,20,20,20,20,200,200,200,200,300,300,300,300,300,300,50,50,50,50,50,50],"storageGB":50,"dataOutGB":100,"needsOsControl":false,"dataOnCampus":false,"sharedCommunity":false}'
```

**1. `POST /api/estimate`** — validates the workload, returns the full breakdown, saves
nothing and needs no database.

```bash
curl -s -X POST $BASE/api/estimate -H "Content-Type: application/json" -d "$BODY"
```

`200` returns the full `EstimateResult`: `input`, `summary` (peak/average traffic etc.),
`recommendation` (service, deployment, reasons, assumptions), `costs` (all IaaS sizes
on-demand and reserved, PaaS, SaaS, on-prem), `cheapest`, `elasticity`, `mixedPlan`,
`breakEven`. For the fixture: PaaS ₹7,800 total, on-demand IaaS Small ₹7,320, SaaS
₹15,000, mixed plan ₹6,168, recommendation PaaS / Public, break-even `null` (not within 36
months). Errors: `400` invalid workload or malformed JSON, `405` (Allow: POST), `500`
generic message. Example `400`:

```json
{ "error": "Invalid workload", "details": [{ "path": "users", "message": "Users must be at least 1" }] }
```

**2. `POST /api/scenarios`** — validates the workload, stores only the input (plus its name)
under a random UUID in Neon and returns the new id.

```bash
curl -s -X POST $BASE/api/scenarios -H "Content-Type: application/json" -d "$BODY"
```

`201` returns `{ "id": "5f0c7a2e-8d4b-4c6f-9a1e-2b7d3c9f4a10" }` (a real response has a
randomly generated UUID). Errors: `400` with field details (nothing is written), `405`
(Allow: GET, POST), `500` generic message.

**3. `GET /api/scenarios`** — lists every saved scenario newest first, each recomputed from
its stored input.

```bash
curl -s $BASE/api/scenarios
```

`200` returns `{ "scenarios": [ { "id": "...", "name": "Example workload", "createdAt":
"2026-12-27T10:30:00.000Z", "result": { ...same shape as POST /api/estimate... } } ] }`
(an empty array when none are saved). Errors: `405` (Allow: GET, POST), `500` generic
message.

**4. `GET /api/scenarios/:id`** — returns one scenario with its recomputed result.

```bash
curl -s $BASE/api/scenarios/5f0c7a2e-8d4b-4c6f-9a1e-2b7d3c9f4a10
```

`200` returns `{ "id": "...", "name": "...", "createdAt": "2026-12-27T10:30:00.000Z",
"result": { ...full EstimateResult... } }`. `404` returns `{ "error": "Scenario not found" }`
for an unknown or over-long id. Errors: `405` (Allow: GET), `500` generic message.

**5. `GET /health`** — never cached; returns the deployment's identity exactly as
`{ "roll_no": ROLL_NO, "problem": 2, "commit": <first 7 chars of VERCEL_GIT_COMMIT_SHA> }`.

```bash
curl -s $BASE/health
```

Example: `{ "roll_no": "REPLACE_WITH_YOUR_ROLL_NUMBER", "problem": 2, "commit": "abc1234" }`.
Errors: `405` (Allow: GET). Works without a database.

Shared error shape: `{ "error": "<message>" }`, plus `details: [{ "path": "<field or
traffic.N or body>", "message": "<reason>" }]` on `400`. Unsupported methods on any index route
return `405 { "error": "Method not allowed" }` with an `Allow` header. Unexpected
server errors (including missing `DATABASE_URL` or a suspended Neon project) return a
generic `500` message and log the real error only on the server.

## 7. Important links

| Item | Link |
| --- | --- |
| Live demo | TODO: paste the live Vercel URL (e.g. `https://…vercel.app`) |
| Health check | TODO: paste `https://…vercel.app/health` and confirm it shows your roll number, `problem: 2` and the 7-character commit |
| Repository | <https://github.com/domainkeeper/badal-bimi> |
| Video walkthrough | TODO: paste the video URL (and confirm sharing/visibility is public) |

## 8. Declaration

I declare that this project is my own work for Cloud Hackathon 2026, Problem 2, and that I
understand and can explain every file. All ABES Cloud prices, recommendations and scaling
results are fictional and are **simulated costs**, not real provider quotes.

- **Name and roll number:** TODO: your full name and roll number (must match section 1 and `/health`).
- **AI tools used:** TODO: list every AI tool or assistant you used and briefly what you used it for (for example: drafting code, documentation or tests). Remove this marker only after the list is accurate.
- **Zero-cost confirmation:** TODO: confirm the two checklist items in section 4 (no card entered and no paid plan on Vercel and Neon).
