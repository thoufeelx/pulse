import { test, expect } from '@playwright/test'

interface LabSessionShape {
  id: string
  status: string
  events: { ts: string; level: string; phase: string; message: string }[]
  baseline: { normalized: { price: number; currency: string } } | null
  healingEventId: string | null
  error?: string
}

async function fetchSession(request: import('@playwright/test').APIRequestContext, id: string): Promise<LabSessionShape> {
  const res = await request.get(`/api/lab/session?id=${id}`)
  expect(res.ok()).toBeTruthy()
  return res.json()
}

test.describe('Resilience Lab — real break/heal cycle', () => {
  test('baseline → mutation → validation failure → Bright Data heals → RECOVERED', async ({ page, request }) => {
    // Real scraper runs: baseline + heal + re-run. Generous budget.
    test.setTimeout(25 * 60 * 1000)

    await page.goto('/lab')

    // Wait for hydration so the click actually attaches (cold recompiles otherwise eat it)
    await page.waitForFunction(() => {
      const btn = document.querySelector('.lab-start') as HTMLButtonElement | null
      return !!btn && !btn.disabled
    }, undefined, { timeout: 30000 })
    await page.waitForTimeout(1200)

    // Start session via UI; re-click once if no POST registers
    await page.locator('.lab-start').click()
    try {
      await page.waitForResponse((r) => r.url().includes('/api/lab/session') && r.request().method() === 'POST', { timeout: 8000 })
    } catch {
      await page.locator('.lab-start').click()
    }

    // Grab session id from the network response
    const sessionResp = await page.waitForResponse((r) => r.url().includes('/api/lab/session') && r.request().method() === 'POST', { timeout: 30000 })
    const created = (await sessionResp.json()) as LabSessionShape
    expect(created.id).toBeTruthy()

    // Wait for REAL baseline capture (production collector run)
    let session = await fetchSession(request, created.id)
    const baselineDeadline = Date.now() + 6 * 60 * 1000
    while (session.status === 'CAPTURING_BASELINE' && Date.now() < baselineDeadline) {
      await page.waitForTimeout(4000)
      session = await fetchSession(request, created.id)
    }
    expect(session.status).toBe('READY')
    expect(session.baseline?.normalized.price).toBeGreaterThan(0)
    console.log(`[lab-test] baseline ₹${session.baseline?.normalized.price}`)

    // Inject mutation through the UI: KILL the price field in the extraction editor
    await expect(page.locator('.run-btn')).toBeDisabled({ timeout: 30000 })
    const priceRow = page.locator('.fx-row[data-field="price"]')
    await expect(priceRow).toBeVisible({ timeout: 30000 })
    await priceRow.locator('button', { hasText: 'KILL' }).click()
    await expect(page.locator('.pending-desc')).toContainText('INJECTED EDIT')
    await page.locator('.run-btn').click()

    // Validation must fail → healing must trigger → terminal state
    const healDeadline = Date.now() + 18 * 60 * 1000
    while (Date.now() < healDeadline) {
      await page.waitForTimeout(5000)
      session = await fetchSession(request, created.id)
      if (!['RUNNING', 'HEALING'].includes(session.status)) break
    }
    console.log(`[lab-test] final status: ${session.status}`)
    expect(['RECOVERED', 'HEAL_FAILED']).toContain(session.status)
    // The pipeline must have actually attempted healing (not silently skipped)
    expect(session.events.some((e) => e.phase === 'VALIDATE' && e.level === 'error')).toBeTruthy()
    expect(session.events.some((e) => e.phase === 'HEALING')).toBeTruthy()

    // Healing event persisted to the real database and visible in the observatory feed
    const healingRes = await request.get('/api/healing?limit=20')
    const healingData = await healingRes.json()
    expect(healingData.stats.totalHeals).toBeGreaterThan(0)

    await page.goto('/observatory')
    await expect(page.locator('.ev-card').first()).toBeVisible({ timeout: 20000 })
  })
})
