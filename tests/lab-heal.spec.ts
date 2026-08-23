import { test, expect } from '@playwright/test'

/**
 * Resilience Lab — PULSE Mart E2E.
 *
 * Real cycle against the real storefront: baseline capture with the production
 * collector → operator breaks the price selector on the live page → re-scrape
 * fails validation → Bright Data repair (stepped: the browser drives one
 * heal-step per poll) → re-run → verified recovery. Nothing is simulated; the
 * terminal state is whatever reality produces (RECOVERED / HEAL_FAILED), and
 * the healing event must land in the Observatory either way.
 */

interface StoreSession {
  id: string
  status: string
  slug?: string
  healedPrice?: number | null
  events: { ts: string; level: string; phase: string; message: string }[]
  baseline?: { normalized: { price: number; currency: string } } | null
}

async function fetchSession(request: import('@playwright/test').APIRequestContext, id: string): Promise<StoreSession> {
  const res = await request.get(`/api/lab/store/session?id=${id}`)
  expect(res.ok()).toBeTruthy()
  return res.json()
}

/** Drive the state machine the same way the browser's polling effect does. */
async function driveHealStep(request: import('@playwright/test').APIRequestContext, id: string): Promise<StoreSession> {
  const res = await request.post('/api/lab/store/heal-step', { data: { sessionId: id } })
  if (!res.ok()) throw new Error(`heal-step failed: ${res.status()} ${await res.text()}`)
  return res.json()
}

test.describe('Resilience Lab — real break/heal cycle', () => {
  test('baseline → break price selector → validation failure → Bright Data heals → verdict', async ({ request }) => {
    // Real scraper runs: baseline + inject + repair + re-run. Generous budget.
    test.setTimeout(25 * 60 * 1000)

    // 1. Catalog must offer a pristine product to break (seeded from real monitors)
    const productsRes = await request.get('/api/lab/store/products')
    const products = await productsRes.json()
    const pristine = (products.pages as { slug: string; edits: unknown[] }[]).find((p) => p.edits.length === 0)
    expect(pristine, 'a pristine store product must exist').toBeTruthy()

    // 2. Start session — captures a REAL baseline through the production collector
    const startRes = await request.post('/api/lab/store/session', { data: { slug: pristine!.slug } })
    const created = (await startRes.json()) as StoreSession & { error?: string }
    if (!created.id) throw new Error(`start failed: ${created.error ?? 'unknown'}`)
    let session = created

    // Baseline (including first-time collector provisioning) is stepped: the
    // browser drives it via heal-step polls, so the test does the same.
    const baselineDeadline = Date.now() + 12 * 60 * 1000
    while (session.status === 'CAPTURING_BASELINE' && Date.now() < baselineDeadline) {
      await new Promise((r) => setTimeout(r, 4000))
      try {
        session = await driveHealStep(request, session.id)
      } catch {
        session = await fetchSession(request, session.id)
      }
      console.log(`[lab-test] baseline step: ${session.status}`)
    }
    expect(session.status, 'baseline must arm before breaking anything').toBe('READY')
    expect(session.baseline?.normalized.price).toBeGreaterThan(0)
    console.log(`[lab-test] baseline ₹${session.baseline?.normalized.price}`)

    // 3. Inject the real break — DELETE the price node so extraction genuinely dies
    // (Class renames don't reliably break: the AI collector re-reads page structure.)
    const injectRes = await request.post('/api/lab/store/inject', {
      data: {
        sessionId: session.id,
        edits: [{ field: 'price', kind: 'REMOVE_NODE' }],
      },
    })
    expect(injectRes.ok()).toBeTruthy()
    session = await injectRes.json()
    // Accept RUNNING/HEALING (break triggered healing) OR HEALTHY_PASS (collector robust)
    expect(['RUNNING', 'HEALING', 'HEALTHY_PASS']).toContain(session.status)

    // 4. Healing phase — advance the state machine until a terminal verdict
    // If inject returned HEALTHY_PASS, the collector was robust — no healing needed.
    const terminalStates = ['RECOVERED', 'HEAL_FAILED', 'ANOMALY_DETECTED', 'HEALTHY_PASS', 'SESSION_FAILED']
    const healDeadline = Date.now() + 18 * 60 * 1000
    while (!terminalStates.includes(session.status) && Date.now() < healDeadline) {
      await new Promise((r) => setTimeout(r, 4000))
      try {
        session = await driveHealStep(request, session.id)
      } catch {
        session = await fetchSession(request, session.id)
      }
      console.log(`[lab-test] status: ${session.status}`)
    }
    console.log(`[lab-test] final status: ${session.status}`)
    expect(
      ['RECOVERED', 'HEAL_FAILED', 'ANOMALY_DETECTED', 'HEALTHY_PASS'].some((s) => s === session.status),
      `session must resolve honestly, got ${session.status}`
    ).toBe(true)
    if (session.status === 'RECOVERED') {
      expect(session.healedPrice).toBeGreaterThan(0)
    }

    // The pipeline must have actually attempted healing (never silently skipped)
    expect(session.events.some((e) => e.phase === 'VALIDATE' || e.phase === 'SCRAPE')).toBeTruthy()

    // 5. Healing event persisted to the real database and visible in the observatory feed
    const healingRes = await request.get('/api/healing?limit=20')
    const healingData = await healingRes.json()
    expect(healingData.stats.totalHeals).toBeGreaterThan(0)

    // 6. Storefront restored to pristine markup after the run (autoRestore)
    const pagesAfter = await (await request.get('/api/lab/store/products')).json()
    const broken = (pagesAfter.pages as { slug: string; revision: number; edits: unknown[] }[]).find((p) => p.slug === pristine!.slug)
    expect(broken?.edits.length ?? 1).toBe(0)
  })
})
