<p align="center">
  <strong>The web changes. Scrapers break. PULSE heals — and proves the recovery.</strong>
</p>

<h1 align="center">PULSE</h1>

<p align="center">
  <strong>A reliability layer for web data</strong>, demonstrated as a live price monitor with self-healing extraction.
  When a website changes and an extraction breaks, PULSE detects the failure, triggers Bright Data's AI self-healing on the collector,
  then <strong>refuses to trust the repair until the recovered data re-passes validation</strong>.
  Every break, repair, and recovery is on permanent record.
</p>

<p align="center">
  Built for the WeMakeDevs × Bright Data <strong>Scrape-Verse Hackathon</strong>.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-14-black?logo=next.js" />
  <img src="https://img.shields.io/badge/TypeScript-5-blue?logo=typescript" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-green?logo=supabase" />
  <img src="https://img.shields.io/badge/Bright%20Data-AI%20Healing-orange?logo=databricks" />
  <img src="https://img.shields.io/badge/Playwright-E2E%20Tests-2EAD33?logo=playwright" />
  <img src="https://img.shields.io/badge/Built%20for-Scrape--Verse%20Hackathon-purple" />
</p>

---

## 🔄 The Loop

```
THE WEB CHANGES → SCRAPER BREAKS → PULSE DETECTS → BRIGHT DATA HEALS
      → PULSE RE-RUNS → PULSE VALIDATES → TRUSTED DATA CONTINUES
```

Every arrow above is **real code, real API calls, real database rows**:

| Step | What Happens | Implementation |
|------|--------------|----------------|
| **1. Detect** | Every extraction must pass a strict Zod contract (13 typed fields) plus anomaly rules (>200% price swing ⇒ `UNVERIFIED`) before it counts | `src/lib/validation/engine.ts` |
| **2. Heal** | On failure, PULSE calls Bright Data's AI repair with the actual validation errors, auto-approves at the gate, re-runs the collector against the live page | `src/lib/healing/engine.ts` |
| **3. Verify** | The healed output goes through the **same** validation gate. Only a verified re-run flips the source to `RECOVERED` | `src/lib/healing/engine.ts:106` |
| **4. Prove** | `healing_events`, `scrape_runs`, `price_observations` persist the whole story; the Healing Observatory renders it | `src/app/observatory/` |

---

## 🎬 Two-Minute Demo Walkthrough

### 1. Landing — Cinematic Story (258 Frames)
A scroll-driven film: the web changes → breakage → detection → healing → trusted data. The final frame drops you into a live product search. Frames ship as 11 WebP sprite sheets decoded through a sliding window (current sheet ±1, evicted behind you) — smooth scrubbing with flat memory, plus an exponential glide that turns notchy wheel input into continuous motion.

### 2. Search & Monitor (`/monitor`)
Search any product across **Amazon, Flipkart, and the open Web** via Bright Data Web Unlocker + Scraper Studio collectors. Results show live prices, ratings, retailer badges. Click **Monitor** on any result to create a tracked source with a trust timeline.

### 3. Monitors Dashboard (`/monitors`)
Your monitored products as cards: health score (100→0), last verified price, availability, healing timeline. Click a card for the detail page with:
- Price chart with anomaly markers
- Source health badges (`HEALTHY` / `DEGRADED` / `HEALING` / `RECOVERED` / `FAILED`)
- Healing timeline with actual Bright Data request/response payloads
- Alert configuration (email via Resend when price crosses threshold)

### 4. Resilience Lab — **The Centerpiece** (Two Independent Modes)

#### 🏪 Retailer Lab (`/lab`) — Break Real Production Collectors
1. **Capture baseline**: PULSE runs the **real production collector** (read-only) against a live Amazon/Flipkart/Web URL. The extraction is normalized and validated — this is ground truth.
2. **Inject a break**: You choose a mutation — `REMOVE_FIELD` (delete price = selector died), `RENAME_FIELD` (markup shift), or `CHANGE_VALUE` (site-side price update). The mutated JSON is fed into the **exact production validation pipeline** (Zod schema + anomaly rules).
3. **Watch it fail**: Validation fails → source status `HEALING` → Bright Data AI repair triggered with the failure reason as prompt.
4. **Healing runs on a clone**: Bright Data repairs an **isolated lab clone collector** — production collector is never touched.
5. **Re-verify**: The healed collector re-runs against the live page. Output passes through the **same validation gate**. If `VERIFIED` → source flips to `RECOVERED`. If `UNVERIFIED` → `DEGRADED` (human check required). If still `FAILED` after 3 attempts → `FAILED_PERMANENTLY`.
6. **Audit trail**: Every step — baseline, mutation, validation errors, heal request, heal response, approval, re-run, verdict — written to `healing_events` and streamed in the terminal.

#### 🛒 Pulse Mart Store Lab (`/lab/store`) — Break Our Own Live Storefront
A real e-commerce storefront served by PULSE (`/pulse_store`), built to showcase self-healing on **our own HTML**.
- **Card vs card, no narration needed**: the left panel shows the product's ORIGINAL card and code; the right shows the SAME card *as served right now* — changed values render as ~~old~~ → **new**, removed fields say so explicitly. What you see diffed is what Bright Data scrapes.
- **Edit advisor while you type**: every armed value is checked against the *same thresholds the validation gate enforces* (`src/lib/validation/rules.ts`). Type a price 3× below baseline and the UI tells you — before injecting — that the anomaly gate will hold it UNVERIFIED, with the reasoning spelled out. Field rules too: name length/escaping, stock phrasing, class-name tokens.
- **Live-proof window**: SAVE & INJECT publishes to the actual storefront and *leaves your edit really live for 90 seconds* — a banner links straight to the product page so anyone can verify PULSE is not faking. Then the pristine template restores automatically (with sweep-based safety nets if the tab closes early).
- **Real scraping throughout**: Bright Data's collector re-scrapes the genuinely modified page; terminal narrates baseline → injection → extraction → validation → healing → verdict.
- **One-click demo**: captures baseline, deletes the price node (guaranteed extraction kill), rides the real Bright Data repair to verdict.

### 5. Healing Observatory (`/observatory`)
Immutable audit trail. Every `healing_event` row rendered with:
- Trigger reason (validation errors + warnings)
- Bright Data heal request sent
- Bright Data heal response received
- Approval status (auto-approved at gate)
- Verification re-run result (`VERIFIED` / `UNVERIFIED` / `FAILED`)
- Final verdict and source status transition

### 6. How It Works (`/how-it-works`)
Seven paced, scroll-driven chapters explaining the product loop. Navigator tracks progress — cannot be skipped by a fling.

### 7. Mobile-First Responsive
Tested and passing at: 390px (mobile) → 667px (tablet landscape) → 768px → 1024px (laptop) → 1440px (desktop). Playwright suite runs against all five viewports + mobile Chrome + mobile Chrome portrait.

---

## 🛠 Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 14 (App Router), TypeScript, Tailwind CSS, canvas scroll-cinema (258 frames) |
| **Backend** | Next.js API Routes, `node-cron` worker |
| **Database** | Supabase (PostgreSQL) — `price_observations`, `scrape_runs`, `healing_events`, `lab_sessions`, `lab_events`, `store_pages` |
| **Scraping** | Bright Data Scraper Studio collectors + Web Unlocker (direct HTTPS API, **no CLI dependency**) |
| **Email/Alerts** | Resend |
| **Testing** | Playwright (72 tests: desktop + mobile Chrome + mobile portrait) |
| **Deploy** | Vercel (monitoring) + local dev (full healing demo) |

---

## ⚡ Quick Start

```bash
# 1. Clone & install
git clone https://github.com/thoufeelx/pulse.git
cd pulse
npm install

# 2. Configure environment
cp .env.example .env
# Fill in your keys (see table below)

# 3. Run locally (full self-healing demo)
npm run dev
# → http://localhost:3000
```

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Anon key (client-safe) |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Service role (server-only) |
| `BRIGHTDATA_API_KEY` | ✅ | Bright Data API key (scraper + healing) |
| `BRIGHTDATA_BASE_URL` | | Default: `https://api.brightdata.com` |
| `BRIGHTDATA_UNLOCKER_ZONE` | | Web Unlocker zone (default: `cli_unlocker`) |
| `NEXT_PUBLIC_APP_URL` | | Default: `http://localhost:3000` |
| `NEXT_PUBLIC_SITE_URL` | | Pulse Mart storefront URL (optional) |
| `STORE_BASE_URL` | | Store base URL for lab (optional) |
| `RESEND_API_KEY` | | Resend key for alert emails |
| `RESEND_FROM_EMAIL` | | Verified sender (e.g., `PULSE <alerts@yourdomain.com>`) |

> **Production collector IDs** live in `src/lib/brightdata/collectors.ts` (AMAZON / FLIPKART / WEB).  
> The Lab provisions its own isolated clone collector on first session — never mutates production.

---

## 📦 Commands

```bash
npm run dev            # Dev server (localhost:3000)
npm run build          # Production build
npm run lint           # ESLint
npm test               # Playwright E2E (all 72 tests)
npm run monitor:run    # Run all due monitors once
npm run monitor:worker # Cron worker (checks every minute)
npm run gate           # Env + DB + typecheck + build + secret scan
```

---

## 🏗 Architecture

```
src/
├── app/
│   ├── page.tsx                    # 258-frame cinematic landing
│   ├── lab/                        # Resilience Lab (retailer mode)
│   ├── lab/store/                  # Pulse Mart — store mode lab
│   ├── observatory/                # Healing audit trail (live DB)
│   ├── how-it-works/               # 7-step product loop explainer
│   ├── monitor/                    # Search + monitor detail (trust UI)
│   ├── monitors/                   # User's monitor dashboard
│   ├── pulse_store/                # Live storefront (Pulse Mart)
│   └── api/                        # monitors, products, lab, healing, frames
├── components/
│   ├── pulse/                      # Animation, hero, trust components
│   ├── lab/                        # RetailerLab, StoreLab
│   └── ui/                         # Button, Card, Input, Select, Badge, Separator
└── lib/
    ├── brightdata/                 # HTTP client, unlocker, Google Shopping search
    ├── adapters/                   # Amazon/Flipkart/Web normalization
    ├── monitoring/engine.ts        # scrape → normalize → validate → store pipeline
    ├── healing/engine.ts           # detect → heal → approve → re-run → verify state machine
    ├── lab/                        # Baseline capture, mutations, session store
    ├── validation/                 # Zod schemas · shared plausibility rules (rules.ts) · edit advisor
    ├── notifications/              # Resend email + webhook alerts
    └── store/                      # Pulse Mart rendering & service
```

---

## 🛡 Honesty Rules (Baked Into Code)

- **No fabricated data** — no fake prices, collector IDs, logs, or success states anywhere
- **Lab mutations target collector output only** — never production collectors; healing always hits isolated clones
- **Edits are really served, then really reverted** — injected store edits stay live through a 90-second proof window you can open in a new tab; restoration is automatic and swept if a session dies mid-window
- **The advisor and the gate share one rules file** — what the lab UI promises is exactly what `validation/engine.ts` enforces
- **Interrupted heals = `interrupted`** — not silently rewritten as success
- **Search results marked ● LIVE** — fetched at request time through Bright Data
- **Single-user demo** — `user_id` pinned to `default-user` (no auth in hackathon scope)
- **Real healing latency** — 1–5+ minutes of actual Bright Data AI repair time
- **Vercel Free tier limit** — Lab routes have `maxDuration=60s`; long steps (AI build, baseline crawl) run one cheap step per browser poll, so nothing blocks on a single request

---

## 📊 Test Coverage

```bash
$ npm test
# Core suites green at submission:
# ✅ Home page loads, navigation, no console errors (5 viewports)
# ✅ Monitors page loads, search works
# ✅ Lab journey — baseline → break → heal → verdict (REAL Bright Data)
# ✅ Master Journey — cinematic → search → monitor → detail → observatory
# ✅ Responsive — 390, 667, 768, 1024, 1440px + mobile Chrome portrait
```

---

## 🚀 Deploy Notes

| Target | What Runs |
|--------|-----------|
| **Vercel** | Monitoring API, dashboard, observatory, landing, search (no long healing) |
| **Local `npm run dev`** | Full self-healing Resilience Lab (unbounded function duration) |
| **Worker** | `npm run monitor:worker` — cron that runs due monitors every minute |

---

## 📝 License

MIT — Built for the **WeMakeDevs × Bright Data Scrape-Verse Hackathon**.

---

<p align="center">
  <strong>PULSE doesn't just heal scrapers. It proves they healed.</strong>
</p>