# PULSE Judge-Audit & Spec-Closure Design — 2026-08-22

## Context

The master hackathon spec is ~80% implemented (258-frame animation, dedicated How It Works page,
redesigned Resilience Lab with isolated clone healing, Observatory on real `healing_events`,
production gate, Playwright suites). An audit found 10 gaps. The owner approved a closure pass plus
a critical judge audit and real-data-driven standout upgrades.

## Goals

1. Close all remaining gaps vs the master spec.
2. Audit the running app as a skeptical judge; eliminate every fake/decorative/unproven element.
3. Add high impact-per-effort upgrades that prove (not assert) self-healing, driven by real backend state only.

## Non-negotiables

- No fabricated data: no hardcoded prices/events/timestamps, no timer-based fake healing.
- 258-frame animation mechanics untouched; copy/reveal changes ride existing systems.
- Green = healthy/verified/recovered; red = failure only. Dark PULSE identity preserved.
- Every change browser-tested; Playwright + gate green before completion claims.

## Gap-closure items (approved)

| # | Item | Approach |
|---|------|----------|
| G1 | Missing "PULSE VERIFIES." | Centered strip (schema ✓ currency ✓ availability ✓) beneath DETECTS/HEALS columns in hero-overlay, same reveal class. |
| G2 | Missing "Even when the web changes." | Support line under final `DATA YOU CAN TRUST.` text, same opacity driver. |
| G3 | Nav deviations | Rename History→Monitors; order Home / How It Works / Monitors / Resilience Lab / Observatory; How It Works → `/how-it-works` navigation. |
| G4 | HIW pacing skippable | Each `.hiw-step` min-height ≈82vh; smooth anchor scroll; keep IntersectionObserver navigator. No scroll-jacking. |
| G5 | Lab safety chip wording | "TEST ENVIRONMENT — Production collector locked. Mutations affect this test run only." |
| G6 | seedFirstObservation bypass | Route seeded observation through `validateAndNormalizeObservation`; persist UNVERIFIED on failure. |
| G7 | Alerts schema mismatch | Inspect remote Supabase `alerts` table via MCP; align code or migration to actual columns. |
| G8 | Broken scripts | `test` → `playwright test`; remove undeclared `glob` from gate (fs-walk replacement). |
| G9 | Stale test assertions | Update master-journey lab panel tags to PRODUCTION COLLECTOR / TEST MUTATION / EXECUTION TRACE. |
| G10 | Test coverage holes | New nav + how-it-works specs (D8/D9); responsive checks for /how-it-works. |

## Judge audit method (Part 1)

Code-level scan for fakes (setTimeout-as-healing, hardcoded prices/events, decorative panels) +
live walkthrough of `/`, `/how-it-works`, `/lab`, `/observatory`, `/monitors`, monitor detail via
Playwright: console errors, failed network calls, screenshot review, state assertions against
Supabase rows. Output: STRONG/WEAK/FAKE verdict table over the 6 judge areas with evidence.

## Upgrade candidates (Part 2, ranked by impact-per-effort)

Only upgrades wired to real backend state qualify. Final selection recorded in the plan doc:

- **S — Live system pulse**: header/lab heartbeat dot + waveform driven by real source health
  (`monitor_sources.health_score` / recent `scrape_runs`), polling existing APIs. Proves liveness.
- **S — Execution trace realism**: lab trace already event-driven; add run IDs + wall-clock deltas
  from persisted rows so the judge can cross-check DB.
- **M — Lab control-room pass**: phase rail (BASELINE→MUTATION→EXTRACT→VALIDATE→HEAL→RE-RUN→VERIFY)
  whose active stage derives from real session status field transitions, not timers.
- **M — Sound cues** (muted-by-default toggle): short tones on DETECT/HEAL/RECOVERED fired from
  actual SSE/poll state changes. Off by default; purely optional.
- **L — 3D pipeline visualization**: deferred unless time remains.

## Verification loop (Part 3)

Per fix: FOUND → FIXED → VERIFIED with real evidence (DB row IDs, API payloads, screenshots).
Final: full Playwright suite, responsive matrix, `npm run gate`, secret scan, re-run judge audit.

## Testing

- Adjusted/new specs: master-journey (lab tags), nav behavior, how-it-works pacing, lab heal E2E
  (existing), observatory, security (no secrets in client bundles/responses).
- Gate must pass; any failure blocks completion claim.
