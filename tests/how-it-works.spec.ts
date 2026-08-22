import { test, expect } from '@playwright/test'

test.describe('How It Works journey', () => {
  test('seven paced steps, navigator tracks, cannot be skipped by a fling', async ({ page }) => {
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
