# PULSE

> The web changes. Scrapers break. PULSE heals — and proves the recovery.

**PULSE is a reliability layer for web data**, demonstrated as a live price monitor.
When a website changes and an extraction breaks, PULSE detects the failure, triggers
Bright Data's AI self-healing on the collector, then **refuses to trust the repair
until the recovered data re-passes validation**. Every break, repair and recovery is
on permanent record.

Built for the WeMakeDevs × Bright Data **Scrape-Verse Hackathon**.

---

## The loop

```
THE WEB CHANGES → SCRAPER BREAKS → PULSE DETECTS → BRIGHT DATA HEALS
      → PULSE RE-RUNS → PULSE VALIDATES → TRUSTED DATA CONTINUES
```

Every arrow above is real code, real API calls, real database rows:

1. **Detect** — every extraction must pass a strict Zod contract (13 typed fields)
   plus anomaly rules (>200% price swing ⇒ UNVERIFIED) before it counts.
2. **Heal** — on failure PULSE calls `bdata scraper heal` with the actual validation
   errors, then `bdata scraper approve`, then re-runs the collector against the live page.
3. **Verify** — the healed output goes through the *same* validation gate. Only a
   verified re-run flips the source to RECOVERED.
4. **Prove** — `healing_events`, `scrape_runs` and `price_observations` rows persist
   the whole story; the Healing Observatory renders it.

## The two-minute demo

1. **Landing (`/`)** — scroll the 258-frame cinematic: the web changes → breakage →
   detection → healing → trusted data. Ends at a live product search.
2. **Resilience Lab (`/lab`)** — the centerpiece:
   - PULSE captures a baseline with the **real production collector** (read-only).
   - You inject a break (delete the price field = selector died).
   - The mutated output runs through the exact production validate pipeline → FAILED.
   - Bright Data healing repairs the **isolated lab clone** — production untouched.
   - Re-run re-validates → RECOVERED, evidence written to the Observatory.
3. **Search & monitor** — search any product (live Bright Data scraping), click
   Monitor, watch trust signals + self-healing timeline on the detail page.
4. **Healing Observatory (`/observatory`)** — every break and recovery ever recorded,
   with the actual request sent to Bright Data and its reply.

## Stack

- **Frontend**: Next.js 14 (App Router), TypeScript, canvas scroll-cinema (258 frames)
- **Backend**: Next.js API routes, node-cron worker
- **Database**: Supabase (PostgreSQL)
- **Scraping**: Bright Data Scraper Studio collectors + Web Unlocker (via `bdata` CLI)
- **Email/webhooks**: Resend

## Setup

```bash
cp .env.example .env     # fill in credentials
npm install

bdata login              # Bright Data CLI auth — required for scraping/healing
npm run dev              # http://localhost:3000
```

### Environment variables

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-role key (server-side only) |
| `BRIGHTDATA_API_KEY` | Bright Data API key |
| `RESEND_API_KEY` | Resend key for alert emails |
| `RESEND_FROM_EMAIL` | Verified sender (defaults to Resend sandbox sender) |

Production collector IDs live in `src/lib/brightdata/collectors.ts`
(AMAZON / FLIPKART / WEB). The Lab provisions its own isolated clone collector on
first session and never mutates production.

## Commands

```bash
npm run dev            # dev server
npm run build          # production build
npm run lint           # eslint
npm test               # Playwright suites (UI journeys incl. lab heal E2E)
npm run monitor:run    # run all due monitors once
npm run monitor:worker # cron worker (checks every minute)
npm run gate           # env + db + typecheck + build + secret scan
```

## Architecture

```
src/
├── app/
│   ├── page.tsx                  # 258-frame cinematic landing
│   ├── lab/                      # Resilience Lab — safe self-healing demo
│   ├── observatory/              # Healing audit trail (live DB)
│   ├── how-it-works/             # 7-step product loop explainer
│   ├── monitor/                  # search + monitor detail (trust UI)
│   └── api/                      # monitors, products, lab, healing, frames
├── components/pulse/             # animation, hero overlay, trust components
└── lib/
    ├── brightdata/               # bdata CLI client, unlocker, Google Shopping search
    ├── adapters/                 # Amazon/Flipkart/Web normalization adapters
    ├── monitoring/engine.ts      # scrape → normalize → validate → store pipeline
    ├── healing/engine.ts         # detect → heal → approve → re-run → verify state machine
    ├── lab/                      # baseline capture, mutations, session store
    ├── validation/               # Zod schemas + anomaly rules
    └── notifications/            # Resend email + webhook alerts
```

## Honesty rules baked into the code

- No fabricated prices, collector IDs, logs or success states — anywhere.
- Mutations in the Lab are applied to the **collector output**, never to production
  collectors; healing always targets the isolated clone.
- Interrupted heals are reconciled to `interrupted` (not silently rewritten as success).
- Search results marked ● LIVE are fetched at request time through Bright Data.

## Known limits

- Single-user demo (no auth); `user_id` pinned to `default-user`.
- Healing takes 1–5+ minutes of real Bright Data time — that's the honest latency of AI repair.
- **Vercel Free tier**: Lab routes have `maxDuration=60s` (Vercel Hobby limit). Healing demo runs locally — deploy monitoring to Vercel, run `npm run dev` locally for full self-healing demo.
- Lab mutations target isolated clone collectors — production is never modified.
