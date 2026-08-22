import { test, expect } from '@playwright/test'

test.describe('Master judge journey', () => {
  test('cinematic intro → search → monitor → detail trust UI → observatory', async ({ page }) => {
    test.setTimeout(240000)

    // 1. Cinematic home loads
    await page.goto('/')
    await expect(page.locator('.ph-logo')).toBeVisible({ timeout: 60000 })

    // 2. Step-scroll through the 258-frame narrative to the final frame search
    for (let i = 0; i < 14; i++) {
      await page.evaluate((step) => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        window.scrollTo(0, max * (step / 13))
      }, i)
      await page.waitForTimeout(350)
    }
    await page.evaluate(() => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo(0, max)
    })
    const searchInput = page.locator('.ph-search input')
    await expect(searchInput).toBeVisible({ timeout: 90000 })

    // 3. Search from the final frame
    await searchInput.fill('Samsung Galaxy S25 Ultra')
    await page.locator('.ph-search-go').click()
    await page.waitForURL(/\/monitor\?q=/)
    await expect(page.locator('.mm-card').first()).toBeVisible({ timeout: 120000 })
    await expect(page.locator('.mm-live-badge').first()).toBeVisible()

    // 4. Start monitoring the first result
    await page.locator('.mm-monitor-btn').first().click()
    await page.waitForURL(/\/monitor\/[a-f0-9-]{36}/, { timeout: 120000 })

    // 5. Detail page: trust signals + healing timeline render from real data
    await expect(page.locator('.md-trust')).toBeVisible({ timeout: 60000 })
    await expect(page.locator('.md-panel-title', { hasText: 'Self-Healing Timeline' })).toBeVisible()
    await expect(page.locator('.md-title')).not.toBeEmpty()

    // 6. Observatory renders live audit trail
    await page.goto('/observatory')
    await expect(page.locator('.obs-title')).toContainText('Every Break')
    await expect(page.locator('.stat').first()).toBeVisible()
  })

  test('resilience lab page renders console + pipeline layout', async ({ page }) => {
    await page.goto('/lab')
    await expect(page.locator('.lab-title')).toContainText('Break It')
    await expect(page.locator('.panel-tag').nth(0)).toHaveText('LIVE EXTRACTION')
    await expect(page.locator('.panel-tag').nth(1)).toHaveText('EDIT THE EXTRACTION · RUN')
    await expect(page.locator('.panel-tag').nth(2)).toHaveText('PRODUCTION COLLECTOR')
    await expect(page.locator('.panel-tag').nth(3)).toHaveText('EXECUTION TRACE')
    await expect(page.locator('.seg button', { hasText: 'AMAZON' })).toBeVisible()
  })
})
