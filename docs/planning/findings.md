# PULSE — Findings

Research facts from inspection (2026-08-22). Decisions live in task_plan.md; full audit in PULSE_IMPROVEMENT_LOG.md.

## Architecture map
- Landing: `src/app/page.tsx` = ScrollAnimation (canvas, 258 frames from `/api/frame/[n]` → `enhanced-ui-webp/`) + HeroOverlay (all narrative chapters, wheel easing) + LoadingScreen (critical-frame gate).
- Frame pipeline: `src/lib/frames.ts` — shared image cache, CONCURRENCY=10, CRITICAL_FRAMES=32.
- Search: `/api/products` → `google-search.ts` → `unlocker.scrapeHtml` (bdata CLI) → regex parse Google Shopping offers/carousel; fallback direct Amazon/Flipkart scrape.
- Monitor create: `/api/monitors` POST — product/source/collector rows, validated seed observation, async URL resolve + JSON-LD enrichment.
- Run pipeline: `monitoring/engine.runMonitorSource` — bdata scraper run (AMAZON/FLIPKART) or details scrape (WEB) → adapter normalize → zod validate → observation insert → alerts; FAILED branch triggers healing.
- Healing: `healing/engine.initiateHealing` — healing_events row → bdata heal → approve → re-run → re-validate → RECOVERED/FAILED. Lab calls initiateHealing directly on isolated clone.
- Lab: in-memory session store (`lab/store.ts`, TTL 2 h) + `lab/pipeline.ts`; baseline via PRODUCTION_COLLECTORS read-only; mutations applied to output JSON only (`lab/mutations.ts`).
- Observatory: `/api/healing` GET aggregates healing_events + monitor_sources + stats; 5 s client polling.
- Scheduler: `scripts/scheduler.ts` node-cron 1 min → POST /api/internal/run-source (bearer service key).
- DB: Supabase service-role client, no auth (user_id hardcoded 'default-user'). Tables: monitors, monitor_sources, scraper_collectors, price_observations, scrape_runs, healing_events, alerts, notification_events, products, product_variants.

## Ground truth (verified)
- tsc clean; lint warnings only (<img> etc.); dev server renders all routes with 0 console errors / 0 failed requests (Playwright audit, shots/audit/*).
- Live search returned 12 real listings ("playstation 5").
- DB: 4 monitors, 4 sources, 5 observations, 1 healing event, 4 scrape_runs.
- Real healing exercised today: baseline VERIFIED 07:51 → BREAK EXTRACTION → validation_failed → healing initiated 07:53 on lab clone c_mt3zqhflsmlv6m6qe.

## Bugs found
1. `/api/monitors/[id]/health`: invalid PostgREST embedded syntax (`order:`/`limit:` inside select parens) AND no caller → dead+broken.
2. `healing_attempts` never incremented anywhere → FAILED_PERMANENTLY cap unreachable.
3. Interrupted heal ⇒ eternal stuck state: healing_events 'initiated' forever, source HEALING forever (evidence: today's 07:53 row). No reconciliation.
4. Success path never restores status: checkAndHealIfNeeded only called on FAILED branch → sources stuck HEALING/FAILED/DEGRADED even after verified runs.
5. HIW page shows wrong hardcoded truncated collector IDs vs real ones.
6. AmazonAdapter fabricates brand 'Samsung' when missing.
7. Landing "● LIVE EXTRACTION" panel overclaims liveness (decorative mock).
8. Alerts default sender `alerts@pulse.example.com` fails Resend verification → would always mark FAILED.
9. `.ph-headline-sub` text-align:justify creates rivers at headline widths.

## Environment
- bdata CLI 0.3.5 installed & authed; `scraper heal` stops at approval gate unless --auto-approve; exec timeout 300 s < CLI poll default 600 s.
- Dev server cold-compile ~30 s/route — must warm before demo.

## Decisive finding (E2E rounds 1–4): heal approval gate
- Bright Data's AI repair runs planner → code_fixer → css_selector_extractor → preview runners → request_fulfillment_validator (all visible in trace), then **pauses at an approval gate**: the regenerated code must be ACCEPTED before it is assigned to the collector.
- Without `--auto-approve`, the CLI stalls at that gate; our 300 s exec timeout killed it mid-poll → healing marked failed, and the separate `bdata scraper approve` call never ran.
- Round 3 evidence: real AI repair ran ~5 min on a fresh clone then hit the gate.
- Fix landed: `healScraper` now passes `--auto-approve --auto-save` with a 900 s timeout; `initiateHealing` records `repair_approved=true` and tolerates an already-approved repair on the explicit approve step.
- Related real-world find: interrupted heals wedge a server-side repair job → 409 "Another refactor job is still in progress" on next heal attempt. Handled via busy-detection + retry; wedged lab clone rotated (fresh clone c_mt4ah3641tm6sf4skw provisioned and captured a VERIFIED baseline).
- Hydration lesson from E2E: clicking Start Session before React hydration attaches handlers does nothing — script now waits for hydration + verifies the session POST registered.
