# PULSE Judge-Audit & Spec-Closure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close all remaining master-spec gaps, eliminate every fake/decorative element found by a skeptical-judge audit, and add real-data-driven standout upgrades — with Playwright + production-gate proof.

**Architecture:** Next.js 14 App Router; landing = 258-frame scroll canvas (`hero-overlay.tsx`) that must not change mechanically; dedicated pages for How It Works / Lab / Observatory; Supabase persistence; Bright Data via `bdata` CLI; lab healing on isolated clone collectors only.

**Tech Stack:** Next 14.2.15, React 18, TypeScript, Tailwind (mostly inline CSS), Zod validation, Supabase, Playwright 1.62, tsx.

## Global Constraints

- NEVER fake: no hardcoded prices/events/timestamps, no `setTimeout`-as-healing, no invented data.
- Do NOT change: frame count/timing, scroll→frame mapping, canvas geometry, DOM structure of the animation.
- Colors: green (#2ee56b family) = healthy/verified/recovered/healing-success ONLY; red = failure ONLY.
- Copy is short, uppercase display style; no paragraphs in cinematic sections.
- Every task ends browser-tested; commits only after secret scan of the diff.

---

### Task 1: Landing narrative completion — PULSE VERIFIES + payoff support line

**Files:**
- Modify: `src/components/pulse/hero-overlay.tsx` (~line 726–752 second section; ~line 843 final text; CSS template block)

**Interfaces:**
- Consumes: existing reveal classes `secondRevealCls()`, `textOpacity` state, `.ph-eyebrow-green`.
- Produces: new markup `.ph-verify`, `.ph-how-next-sub` used by Task 8 tests.

- [ ] **Step 1: Add PULSE VERIFIES strip.** Inside `.ph-section` (second section), after the closing `</div>` of the two-column `.ph-hero-row` (after line 751), insert:

```tsx
<div className={secondRevealCls()} style={{ transitionDelay: '240ms' }}>
  <div className="ph-verify">
    <div className="ph-eyebrow-green">| &nbsp;PULSE VERIFIES&nbsp; |</div>
    <div className="ph-verify-checks">
      <span>schema ✓</span>
      <span>currency ✓</span>
      <span>availability ✓</span>
      <span>anomaly ✓</span>
    </div>
  </div>
</div>
```

- [ ] **Step 2: Add supporting payoff line.** Replace the single span at ~line 843 with a stacked group:

```tsx
<div className="ph-how-next-stack" style={{ opacity: textOpacity, transform: `translateY(${(1 - textOpacity) * 18}px)` }}>
  <span className="ph-how-next-text">DATA YOU CAN TRUST.</span>
  <span className="ph-how-next-sub">Even when the web changes.</span>
</div>
```

(If `.ph-how-next-text` had its own absolute positioning/opacity inline styles, move them to the stack wrapper so both lines share one driver.)

- [ ] **Step 3: Add CSS** near `.ph-eyebrow-green` and `.ph-how-next-text` rules respectively:

```css
.ph-verify{margin-top:clamp(36px,6vh,72px);text-align:center;}
.ph-verify .ph-eyebrow-green{display:inline-block;}
.ph-verify-checks{display:flex;justify-content:center;flex-wrap:wrap;gap:clamp(18px,2.5vw,40px);margin-top:16px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12px;letter-spacing:.22em;color:rgba(125,211,168,.85);}
.ph-how-next-stack{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;}
.ph-how-next-sub{display:block;margin-top:14px;font-family:var(--font-inter),'Inter',sans-serif;font-size:clamp(11px,0.9vw,15px);letter-spacing:.3em;color:rgba(255,255,255,.55);text-transform:uppercase;}
```

- [ ] **Step 4: Verify.** Run dev server; scroll to detect/heal chapter and finale; confirm strip + sub render inside existing regions, no layout shift, animation smooth.
- [ ] **Step 5: Commit** `feat(hero): PULSE VERIFIES strip + payoff support line`.

### Task 2: Header nav — rename/reorder/route + dead CTA fix

**Files:**
- Modify: `src/components/pulse/hero-overlay.tsx` (lines ~600–615 `handleNavClick`; ~650–656 nav)

**Interfaces:** Produces exact nav labels `['Home','How It Works','Monitors','Resilience Lab','Observatory']` consumed by Task 8 `nav.spec.ts`. Also fixes dead `handleNavClick('Monitor')` branch (hero CTA at line 700 currently matches no case → button does nothing).

- [ ] **Step 1: Replace handleNavClick** with:

```tsx
const handleNavClick = (label: string) => {
  if (label === 'Home') {
    scrollToTop()
  } else if (label === 'How It Works') {
    window.location.href = '/how-it-works'
  } else if (label === 'Monitors' || label === 'History') {
    window.location.href = '/monitors'
  } else if (label === 'Observatory') {
    window.location.href = '/observatory'
  } else if (label === 'Resilience Lab') {
    window.location.href = '/lab'
  } else if (label === 'Monitor' || label === 'Start Monitoring') {
    const max = document.documentElement.scrollHeight - window.innerHeight
    window.scrollTo({ top: max, behavior: 'smooth' })
  }
}
```

Remove `scrollToProgress` if now unused (grep first).

- [ ] **Step 2: Replace nav items** (order per B34):

```tsx
<nav className="ph-nav">
  <span onClick={() => handleNavClick('Home')}>Home</span>
  <span onClick={() => handleNavClick('How It Works')}>How It Works</span>
  <span onClick={() => handleNavClick('Monitors')}>Monitors</span>
  <span onClick={() => handleNavClick('Resilience Lab')}>Resilience Lab</span>
  <span onClick={() => handleNavClick('Observatory')}>Observatory</span>
</nav>
```

- [ ] **Step 3: Verify** hover-red still applies (global `.ph-nav span:hover` rule untouched), header height unchanged, all five routes navigate, hero "Monitor ↗" CTA scrolls to search.
- [ ] **Step 4: Commit** `feat(nav): Monitors rename + spec order + HIW routing + live Monitor CTA`.

### Task 3: How It Works pacing — non-skippable steps

**Files:**
- Modify: `src/app/how-it-works/how-it-works-content.tsx` (CSS lines 74–75; nav anchors line 186–193)

**Interfaces:** Produces `.hiw-step` count 7, page height >6 viewports, smooth anchor clicks — consumed by Task 8 `how-it-works.spec.ts`.

- [ ] **Step 1: Pace sections.** Replace `.hiw-steps`/`.hiw-step` rules:

```css
.hiw-steps{display:flex;flex-direction:column;gap:0;}
.hiw-step{min-height:82vh;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(28px,4vw,72px);align-content:center;scroll-margin-top:12vh;}
```

- [ ] **Step 2: Smooth anchors.** Add handler and use it on nav links (prevents instant jump, keeps IntersectionObserver active states):

```tsx
const scrollToStep = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
// nav:
<a key={s.id} href={`#${s.id}`} onClick={(e) => scrollToStep(e, s.id)} className={active === s.id ? 'on' : ''}>
```

- [ ] **Step 3: Verify manually:** wheel-scroll fast from top — each step occupies most of a screen; navigator tracks; CTA reachable at end; mobile (≤900px) unaffected except taller sections (acceptable).
- [ ] **Step 4: Commit** `feat(hiw): paced 82vh step sections + smooth anchor nav`.

### Task 4: Lab safety boundary wording (B29)

**Files:** Modify `src/app/lab/page.tsx:222`.

- [ ] **Step 1:** Replace chip content:

```tsx
<div className="boundary-chip"><span className="lock">🔒</span> TEST ENVIRONMENT — Production collector locked. Mutations affect this test run only.</div>
```

- [ ] **Step 2: Verify** no overflow at 1280×720; commit `chore(lab): spec-exact safety boundary wording`.

### Task 5: Validation-gated observation persistence (honesty fix)

**Files:**
- Modify: `src/app/api/monitors/route.ts`
- Reference shapes: `ProductObservationSchema` requires `productName`(min1), `price`>0, `currency` len≤3 default INR, `availability` enum, `productUrl` valid URL, `source` min1, ISO `scrapedAt`.

**Interfaces:**
- Consumes: `validateAndNormalizeObservation(rawData, ctx)` + `getPreviousObservation(monitorSourceId)` from `@/lib/validation/engine`.
- Produces: private helper `persistValidatedObservation` used by all three write paths; behavior contract — FAILED ⇒ no row persisted + warn log; UNVERIFIED ⇒ row persisted with status UNVERIFIED + warnings; VERIFIED ⇒ as today.

- [ ] **Step 1: Add import + helper** after imports:

```ts
import { validateAndNormalizeObservation, getPreviousObservation } from '@/lib/validation/engine'

async function persistValidatedObservation(
  raw: Record<string, unknown>,
  ctx: { monitor: any; source: any; productId: string },
  opts?: { imageUrl?: string | null }
): Promise<boolean> {
  try {
    const previous = await getPreviousObservation(ctx.source.id)
    const result = await validateAndNormalizeObservation(
      raw,
      {
        monitorId: ctx.monitor.id,
        monitorSourceId: ctx.source.id,
        productId: ctx.productId,
        previousObservation: previous
          ? { price: previous.price, currency: previous.currency, availability: previous.availability, observedAt: previous.observed_at }
          : undefined,
      }
    )
    if (result.status === 'FAILED') {
      console.warn(`[PULSE] Observation rejected by validation (${ctx.source.source_name}): ${result.errors.join('; ')}`)
      return false
    }
    await supabase.from('price_observations').insert({
      monitor_id: ctx.monitor.id,
      monitor_source_id: ctx.source.id,
      product_id: ctx.productId,
      price: result.normalizedData.price,
      currency: result.normalizedData.currency,
      availability: result.normalizedData.availability,
      image_url: opts?.imageUrl ?? result.normalizedData.imageUrl ?? null,
      product_url: result.normalizedData.productUrl || ctx.source.target_url,
      source: ctx.source.source_name,
      observed_at: new Date().toISOString(),
      validation_status: result.status,
      validation_errors: result.warnings.length ? { warnings: result.warnings } : null,
    })
    console.log(`[PULSE] Persisted ${result.status} observation ₹${result.normalizedData.price} (${ctx.source.source_name})`)
    return true
  } catch (error) {
    console.error('[PULSE] persistValidatedObservation failed:', error)
    return false
  }
}
```

Note: engine's context type names the field `previousObservation` with camelCase keys `{price,currency,availability,observedAt}` — map DB snake_case as shown.

- [ ] **Step 2: Rewrite seedFirstObservation** body to build schema-valid raw then delegate:

```ts
async function seedFirstObservation(monitor: any, source: any, productId: string, price: number, imageUrl?: string) {
  await persistValidatedObservation(
    {
      productName: product?.name || monitor.name || 'Unknown Product',
      price,
      currency: 'INR',
      availability: 'in_stock',
      imageUrl: imageUrl ?? '',
      productUrl: source.target_url,
      source: source.source_name,
      scrapedAt: new Date().toISOString(),
    },
    { monitor, source, productId },
    { imageUrl }
  )
}
```

(`product` is module-visible within POST flow — pass name through instead if scope requires; signature may take `productName` param.)

- [ ] **Step 3: Rewrite tryAiScraperFallback insert** to delegate: pass already-normalized `obs` fields into `persistValidatedObservation(obs as unknown as Record<string, unknown>, …)` (obs already satisfies schema shape).
- [ ] **Step 4: Rewrite enrichWithDetails details-price path** (lines ~155–167): build raw from `details` (`productName: product.name`, `price: details.price`, `currency: details.currency || 'INR'`, availability mapped as today, `imageUrl: details.imageUrl ?? ''`, `productUrl: source.target_url`, `source: source.source_name`, ISO `scrapedAt`) and delegate; remove direct insert. Keep `raw_data: { detail_scrape: true }` behavior by adding `rawData: { detail_scrape: true }` to raw if desired.
- [ ] **Step 5: Verify:** `npx tsc --noEmit` clean; create a monitor via UI against dev server → newest `price_observations` row has non-VERIFIED only when validation says so (query Supabase MCP or API). Master-journey test still shows first price (Task 8 re-runs it).
- [ ] **Step 6: Commit** `fix(pipeline): every persisted observation passes the real validation gate`.

### Task 6: Script hygiene — package.json + gate glob removal

**Files:**
- Modify: `package.json` (scripts.test)
- Modify: `scripts/production-gate.ts` (remove undeclared `glob` dep)

- [ ] **Step 1:** `"test": "playwright test"` in package.json.
- [ ] **Step 2:** In production-gate.ts delete `import { glob } from 'glob'`; add fs walk and use in `secretScan()`:

```ts
import { readdirSync } from 'fs'
const IGNORE_DIRS = new Set(['node_modules', '.next', 'out', 'build', '.git', 'test-results', 'playwright-report', 'enhanced-ui-webp'])
function walk(dir: string, out: string[] = []): string[] {
  let entries: ReturnType<typeof readdirSync>
  try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return out }
  for (const e of entries) {
    if (IGNORE_DIRS.has(e.name)) continue
    const p = `${dir}/${e.name}`
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}
```

In `secretScan()` replace glob call with:
```ts
const files = walk('.').filter((f) =>
  !f.startsWith('./.env') && !/\.(log|png|jpg|jpeg|webp|gif|ico|woff2?|ttf|eot|mp4|webm|zip|tsbuildinfo)$/i.test(f)
)
```
(keep existing md/json/lock skip + binary check).

- [ ] **Step 3:** Run `npm run gate` — env/db/typecheck/build all pass, secret scan clean.
- [ ] **Step 4: Commit** `fix(scripts): playwright test script; drop undeclared glob dep from gate`.

### Task 7: Alerts type alignment

**Files:** Modify `src/types/index.ts` Alert interface; optionally `src/app/api/monitors/[id]/alerts/route.ts`.

- [ ] **Step 1:** Add optional fields matching remote schema: `type?: 'PRICE_DROP'|'PRICE_INCREASE'|'BACK_IN_STOCK'|'OUT_OF_STOCK'`, `webhook_url?: string|null`, `variant?: string|null`, `color?: string|null`.
- [ ] **Step 2:** In alerts POST route accept optional `type` (validate against enum, default PRICE_DROP) and `webhook_url`; include in insert. Keep minimal.
- [ ] **Step 3:** `npx tsc --noEmit`; commit `fix(types): align Alert with alerts table columns`.

### Task 8: Test updates — stale assertions fixed + D8/D9/D6 coverage

**Files:**
- Modify: `tests/master-journey.spec.ts` (lines 51–54)
- Create: `tests/nav.spec.ts`
- Create: `tests/how-it-works.spec.ts`

- [ ] **Step 1: Fix lab assertions:**

```ts
await expect(page.locator('.panel-tag').nth(0)).toHaveText('PRODUCTION COLLECTOR')
await expect(page.locator('.panel-tag').nth(1)).toHaveText('TEST MUTATION')
await expect(page.locator('.panel-tag').nth(2)).toHaveText('EXECUTION TRACE')
await expect(page.locator('.seg button', { hasText: 'AMAZON' })).toBeVisible()
```

- [ ] **Step 2: Create tests/nav.spec.ts:**

```ts
import { test, expect } from '@playwright/test'

test.describe('navigation & security surface', () => {
  test('header labels/order, About Us gone, routes work', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.ph-logo')).toBeVisible({ timeout: 60000 })
    await expect(page.locator('.ph-nav span')).toHaveText(['Home', 'How It Works', 'Monitors', 'Resilience Lab', 'Observatory'])
    await expect(page.getByText('About Us')).toHaveCount(0)

    await page.locator('.ph-nav span', { hasText: 'How It Works' }).click()
    await page.waitForURL(/\/how-it-works$/)
    await expect(page.locator('.hiw-title')).toBeVisible()

    for (const [label, url] of [['Resilience Lab', /\/lab/], ['Observatory', /\/observatory/], ['Monitors', /\/monitors/]] as const) {
      await page.goto('/')
      await expect(page.locator('.ph-logo')).toBeVisible({ timeout: 60000 })
      await page.locator('.ph-nav span', { hasText: label }).click()
      await page.waitForURL(url)
    }
  })

  test('hero Monitor CTA scrolls to final search', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.ph-logo')).toBeVisible({ timeout: 60000 })
    await page.locator('.ph-cta').click()
    await expect(page.locator('.ph-search input')).toBeVisible({ timeout: 90000 })
  })

  test('no secrets in client html/storage', async ({ page }) => {
    await page.goto('/')
    const html = await page.content()
    expect(html).not.toMatch(/re_[A-Za-z0-9]{20,}/)
    expect(html).not.toMatch(/SUPABASE_SERVICE_ROLE/)
    const storage = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
    expect(storage).not.toMatch(/re_[A-Za-z0-9]{20,}/)
    expect(storage).not.toMatch(/SUPABASE_SERVICE_ROLE/)
  })
})
```

- [ ] **Step 3: Create tests/how-it-works.spec.ts:**

```ts
import { test, expect } from '@playwright/test'

test.describe('How It Works journey', () => {
  test('seven paced steps, navigator tracks, cannot be skipped by fling', async ({ page }) => {
    await page.goto('/how-it-works')
    await expect(page.locator('.hiw-title')).toBeVisible()
    await expect(page.locator('.hiw-step')).toHaveCount(7)

    const screens = await page.evaluate(() => document.documentElement.scrollHeight / window.innerHeight)
    expect(screens).toBeGreaterThan(6)

    const seen = new Set<string>()
    for (let i = 1; i <= 10; i++) {
      await page.evaluate((f) => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        window.scrollTo(0, max * f)
      }, i / 10)
      await page.waitForTimeout(250)
      const active = await page.locator('.hiw-nav a.on').textContent().catch(() => null)
      if (active) seen.add(active.trim())
    }
    expect(seen.size).toBeGreaterThanOrEqual(3)

    await expect(page.locator('.hiw-cta')).toBeVisible()
  })
})
```

- [ ] **Step 4:** Run `npx playwright test tests/nav.spec.ts tests/how-it-works.spec.ts tests/master-journey.spec.ts` — green (dev server auto-starts).
- [ ] **Step 5: Commit** `test: fix stale lab tags, add nav/HIW/security specs`.

### Task 9: Live judge audit (Part 1) — verdicts with evidence

**Files:**
- Create: `docs/superpowers/audits/2026-08-22-judge-audit.md`

- [ ] **Step 1:** Dev server up; drive `/`, `/how-it-works`, `/lab` (start session, run BREAK EXTRACTION preset end-to-end), `/observatory`, `/monitors`, one monitor detail — collect console errors, failed requests, screenshots, DB rows touched (Supabase MCP spot-checks: latest scrape_runs/healing_events rows match trace).
- [ ] **Step 2:** Write verdict table (STRONG/WEAK/FAKE per the 6 judge areas) citing evidence; list every decorative/unproven element found.
- [ ] **Step 3:** Feed findings into Tasks 10 priorities; commit report `docs(audit): skeptical-judge baseline audit`.

### Task 10: Real-data upgrades — phase rail + evidence chips + system pulse

**Files:**
- Modify: `src/app/lab/page.tsx` (rail UI + pulse mount), `src/lib/lab/pipeline.ts` (audit events with row IDs)
- Create: `src/components/pulse/pulse-line.tsx`

**Interfaces:**
- Consumes: `session.status` values CAPTURING_BASELINE/READY/RUNNING/HEALING/RECOVERED/HEALTHY_PASS/ANOMALY_DETECTED/SESSION_FAILED/HEAL_FAILED; `session.events[]` `{ts, level, phase, message}`.
- Produces: `<PulseLine events={…} active={…}/>`; audit events `scrape_runs row <id> persisted`.

- [ ] **Step 1 (backend evidence):** In pipeline.ts make both scrape_runs inserts return the row and emit an AUDIT event:

```ts
const { data: runRow } = await supabase.from('scrape_runs').insert({ …existing fields… }).select('id').single()
if (runRow?.id) addEvent(session.id, 'info', 'AUDIT', `scrape_runs row ${runRow.id} persisted`)
```

(captureBaseline ~line 187 and runLabTest ~line 273.)

- [ ] **Step 2: Phase rail component logic** (inline in lab/page.tsx):

```tsx
const RAIL_STAGES = ['BASELINE', 'MUTATION', 'EXTRACT', 'VALIDATE', 'HEAL', 'RE-RUN', 'VERIFY', 'RESULT'] as const

function railIndex(status?: string, lastPhase?: string): number {
  if (!status) return -1
  switch (status) {
    case 'CAPTURING_BASELINE': case 'READY': return 0
    case 'RUNNING':
      if (lastPhase === 'MUTATION') return 1
      if (lastPhase === 'EXTRACT') return 2
      if (lastPhase === 'VALIDATE' || lastPhase === 'ANOMALY') return 3
      if (lastPhase === 'HEALING') return 4
      return 1
    case 'HEALING': return 4
    case 'ANOMALY_DETECTED': return 3
    case 'RECOVERED': case 'HEALTHY_PASS': return 7
    default: return 7
  }
}
```

Render above `.lab-grid` when session exists; CSS: horizontal flex of small mono labels with 5px dots; done = green dot, current = glowing green dot + white label, future = dim. No timers anywhere.

- [ ] **Step 3: PulseLine** — static SVG polyline recomputed from event timestamps only (spike amplitude ∝ inverse gap since previous event; flatline while idle). No rAF loop, no canned sine wave:

```tsx
'use client'
export default function PulseLine({ events, height = 34 }: { events: { ts: number }[]; height?: number }) {
  const width = 220
  const points = buildPoints(events, width, height) // pure fn: x=idx/(n-1)*width, y spike per event density
  return (
    <svg width={width} height={height} className="pulse-line" aria-hidden="true">
      <polyline points={points} fill="none" stroke="#2ee56b" strokeWidth="1.5" opacity="0.8" />
    </svg>
  )
}
```

(buildPoints implemented in same file; empty events → flat mid line.) Mount inside `.monitor-card` under `.mc-meta`, fed by `session.events`.

- [ ] **Step 4:** Browser-verify during a real BREAK EXTRACTION run: rail advances exactly with trace phases; pulse spikes when events land; RECOVERED lights RESULT stage; refresh resets rail (in-memory session).
- [ ] **Step 5: Commit** `feat(lab): state-driven phase rail, DB-evidence audit events, event-driven pulse line`.

### Task 11: Final regression + post-fix audit re-run

- [ ] **Step 1:** Full `npx playwright test` (all specs incl. responsive matrix + lab-heal real E2E).
- [ ] **Step 2:** `npm run lint`, `npx tsc --noEmit`, `npm run gate` (includes fresh secret scan + production build).
- [ ] **Step 3:** Re-walk judge checklist from Task 9 against the running app; append FOUND→FIXED→VERIFIED section to audit doc; commit `docs(audit): post-fix verification + final gate results`.
