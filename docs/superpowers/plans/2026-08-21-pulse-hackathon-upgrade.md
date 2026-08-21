# PULSE Hackathon Upgrade — Implementation Plan (2026-08-21)

Master spec = user's Master Implementation Brief (§1–55). This doc encodes the execution order.
Rule: incremental phases, verify each, commit each (§29–30). Never mutate production collectors.
Animation (258 frames) preserved; only narrative copy changes.

## Verified facts driving design
- DB schema live in remote Supabase (no local migrations dir): products(11 rows), monitors(0),
  monitor_sources, scraper_collectors, price_observations, scrape_runs, healing_events, alerts,
  notification_events — all RLS-enabled; service-role key used server-side.
- BUG: `alerts` table lacks `type`, `webhook_url`, `variant`, `color`; alerts.ts reads/writes them
  → alert matching silently never matches + insert would fail. Fix via migration.
- BUG: package.json `monitor:worker` → missing scripts/monitor-worker.ts (scheduler.ts exists).
- `.env` untracked/ignored ✓. Untracked artifacts (playwright-report/, test-results/, *.png) need ignoring.
- Healing pipeline: initiateHealing() → healScraper → approveScraper → re-run → re-validate →
  RECOVERED | attempts++ → FAILED_PERMANENTLY at 3. Validation: Zod + anomaly ratio 2x vs previous.
- Preferred collectors hardcoded: AMAZON c_mszqvwfu1i0r0893nw, FLIPKART c_mszqvy… (api/monitors/route.ts).

## Phases

### P0 Checkpoint
- .gitignore += playwright-report/, test-results/, *.png at root, .next.
- Commit current tree verbatim ("checkpoint before hackathon upgrade").

### P1 Verified bug fixes
- Migration: ALTER TABLE alerts ADD COLUMN IF NOT EXISTS type text DEFAULT 'PRICE_DROP',
  webhook_url text, variant text, color text. (Keeps code contract intact.)
- package.json: monitor:worker → tsx scripts/scheduler.ts.
- Verify: npx tsc --noEmit && next build passes with prior refactor deletions.

### P2 Cinematic copy (geometry untouched)
- hero-overlay.tsx only: replace narrative strings per brief §3–4:
  THE WEB CHANGES / SCRAPERS BREAK / PULSE DETECTS / BRIGHT DATA HEALS / TRUSTED DATA;
  HOW IT WORKS steps rewritten; final frame CTA unchanged mechanics.
- Verify: dev-server screenshot of scrolled states; frames count still 258.

### P3 Resilience Lab backend
- src/lib/lab/store.ts — globalThis Map<sessionId, LabSession>; events[]; status machine
  CAPTURING→READY→RUNNING→HEALING→RECOVERED|FAILED|SESSION_FAILED; TTL cleanup.
- src/lib/lab/mutations.ts — applyMutation(rawClone, m): REMOVE_FIELD | RENAME_FIELD |
  CHANGE_VALUE(price). Deep clone; no baseline mutation ever.
- src/lib/lab/pipeline.ts:
  - getOrCreateLabSource(sourceType): lazily creates monitor(is_active=false)+monitor_source+
    scraper_collectors(status='lab') rows flagged config:{lab:true}; product = first real product.
    Scheduler skips is_active=false ⇒ zero production impact.
  - Lab collector: dedicated collector_id per sourceType created ONCE via createScraper()
    (pre-warmed before demo; creation minutes-long), NEVER the preferred/production ID.
    Guard: heal target must match /^lab_/ prefix else refuse.
  - captureBaseline(session): runScraper(PROD collector, url) READ-ONLY once → adapter normalize.
  - runTest(session, mutation): mutated clone → validateAndNormalizeObservation(prev=baseline):
      PASS within ratio → VERIFIED event "legitimate change, healthy" (no healing);
      anomaly >2x → UNVERIFIED/DEGRADED event (anomaly detector demo);
      FAIL → REAL initiateHealing(labSourceId, labCollectorId, …) async; poll healing_events row.
  - All milestones appended to session.events + persisted scrape_runs/healing_events rows.
- Routes: POST+GET /api/lab/session (create/fetch by id), POST /api/lab/run {sessionId, mutation}.
- Honesty rule: left panel "PRODUCTION PIPELINE CONTRACT" renders REAL runtime values:
  collector id, extraction description builder output, adapter field map, Zod shape keys
  (introspected from schemas.ts at runtime — no hardcoded field lists).

### P4 Resilience Lab frontend /lab
- Three-part layout per brief §9: left pipeline contract (real code), center editor (mutation
  form limited to 3 real types), right live execution trace (event log w/ timestamps, statuses).
- Poll GET /api/lab/session?id every 1.5s while RUNNING/HEALING. Refresh resets session (in-memory).

### P5 Healing Observatory
- GET /api/healing?limit=50 → healing_events ⨝ monitor_sources (+lab flag), source health grid.
- /observatory: live feed cards (trigger_reason, repair_approved, verification_result, timing)
  + per-source state chips incl. LAB sources marked RESILIENCE LAB.

### P6 Monitor detail upgrades
- healing-timeline component: vertical timeline from existing healing_events payload ([id]/route.ts
  already returns it). Trust signals: VERIFIED badge when latest obs validation_status='VERIFIED',
  last verified ts, auto-healed count 7d, uptime % from scrape_runs.

### P7 Search flow polish
- /monitor results cards: honest badges — fresh search = LIVE ● ; monitored+verified = VERIFIED ✓.
- Keep single search entry (home → /monitor?q=). Remove any duplicate search UI if found.

### P8 Playwright
- tests/master-journey.spec.ts: home cinematic scroll → HOW box dismiss → final-frame CTA →
  /monitor?q= results → open/create monitor → detail trust UI → /lab full break-heal-recover flow
  (asserts REAL healing_events row appears) → /observatory shows it.
- tests/responsive.spec.ts: lab+observatory at 1440/1024/768/390 widths.
- Reuse existing fixtures/timeouts; animation kept but tests tolerate slow preload (waits, not sleeps).

### P9 Security + gate
- Scan tracked files for secret patterns (re_[A-Za-z0-9]{20,}, eyJ… JWT, api key UUIDs); confirm
  .env ignored; recommend key rotation post-hackathon.
- scripts/production-gate.ts: env presence (names only) → DB ping → secret scan → tsc → build
  optional flags; prints PASS/FAIL table; npm run gate.

### P10 Final verification
- Full Playwright run + manual browser pass on / , /lab, /observatory, monitor detail.
- Strategic completion report vs brief checklist.

## Out of scope (per brief §27): auth, mobile app, browser extension, light theme, fake data.
