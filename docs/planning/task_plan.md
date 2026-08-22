# PULSE — Hackathon Audit & Improvement Plan

**Goal:** Audit the entire PULSE project (WeMakeDevs × Bright Data Scrape-Verse), score it as a judge, then implement highest-impact fixes autonomously.

**Hard constraints from the user:**
- DO NOT remove/replace/simplify the ~258-frame scroll animation
- DO NOT fake features (no fake collector IDs, prices, logs, healing events) — anything simulated must be clearly labeled Demo/Simulation Mode
- Never mutate the production collector; demo healing must use a safe clone
- Inspect → Audit → Prioritize → Implement → Test → Polish → Re-audit
- Maintain PULSE_IMPROVEMENT_LOG.md

## Phases

### Phase 1 — Deep inspection (no code changes)
- [ ] Map repo structure, scripts, configs, env vars
- [ ] Trace landing/animation pipeline (258 frames): loading, scroll mapping, preload
- [ ] Trace monitor creation → source → collector → run → validate → observe → heal → notify
- [ ] Trace Bright Data integration (CLI/API usage, healing, approval)
- [ ] Trace Supabase schema + RLS + auth paths
- [ ] Trace Lab / Resilience Lab / healing observatory
- [ ] Classify every feature: WORKING / PARTIAL / BROKEN / MOCKED / HARDCODED / UNUSED / UNREACHABLE / UNVERIFIED
- [ ] Run build + lint + tests to get ground truth

### Phase 2 — Audit report
- [ ] Write audit (A–J sections) + scores /12 dimensions into PULSE_IMPROVEMENT_LOG.md
- [ ] Prioritize P0/P1/P2/P3

### Phase 3 — Implementation (ordered)
- [ ] P0: broken functionality + demo reliability
- [ ] P1: self-healing visibility, product narrative, demo mode (safe clone)
- [ ] P1: 258-frame story sync + copy
- [ ] P2: UI/UX polish, typography, alignment, responsive
- [ ] P2: code quality, perf (measured only)
- [ ] Final QA: lint, tsc, build, tests, route checks

### Phase 4 — Final judge review
- [ ] Fresh-eyes judge pass, final score, demo script, remaining weaknesses

## Decisions
- Audit written to PULSE_IMPROVEMENT_LOG.md (sections A–J + scores + P0–P3).
- Healing state machine hardened first (P0): attempts increment, stale-heal reconciliation, success-path restore.
- Dead `/api/monitors/[id]/health` route deleted rather than fixed (unreachable).
- Lab monitor hidden from My Monitors list (infrastructure, not user data).
- Landing "LIVE EXTRACTION" prop relabelled honestly; HIW collector IDs now runtime-derived.
- Real-world find: interrupted heals wedge a server-side Bright Data repair job → 409 on next heal. Added busy-detection + retry in healScraper; rotated the wedged lab clone.

## Progress notes
- Session start 2026-08-22. Inspection complete; audit complete; P0+P1 fixes landed.
- Reconciliation verified live (stuck event → interrupted, source released).
- Lab E2E round 1: baseline VERIFIED, break fired, heal rejected 409 (wedged remote job) → root-caused, retry added, clone rotated.
- Rounds 2–4: fresh clone provisioned + VERIFIED baseline; real AI repair ran (planner → code_fixer → css_selector_extractor → preview runners) but stalled at Bright Data's **approval gate** — regenerated code must be ACCEPTED before assignment. User confirmed: acceptance happens via email/dashboard normally; API path is `scraper approve` / `--auto-approve`.
- Fix: heal now `--auto-approve --auto-save`, 15 min timeout, repair_approved recorded. Round 5 running to prove RECOVERED end-to-end.
- Remaining: confirm RECOVERED E2E, Playwright suites, production build, final browser sweep, tmp cleanup, re-audit.
