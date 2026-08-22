import { test, expect, Page } from '@playwright/test'

async function waitIntroReady(page: Page) {
  await page.locator('[data-testid="loading-screen"]').waitFor({ state: 'detached', timeout: 60000 }).catch(() => {})
  await expect(page.locator('.ph-logo')).toBeVisible({ timeout: 60000 })
}

test.describe('navigation & security surface', () => {
  test.beforeEach(async ({ viewport }) => {
    test.skip(!!viewport && viewport.width < 1100, 'header nav is a desktop experience')
    test.setTimeout(150000)
  })

  test('header labels/order, About Us gone, nav routes work', async ({ page }) => {
    await page.goto('/')
    await waitIntroReady(page)
    await expect(page.locator('.ph-nav span')).toHaveText(['Home', 'How It Works', 'Monitors', 'Resilience Lab', 'Observatory'])
    await expect(page.getByText('About Us')).toHaveCount(0)

    // How It Works opens the in-animation chapter (scrolls to the HOW box)
    await page.locator('.ph-nav span', { hasText: 'How It Works' }).click()
    await expect(page.locator('.ph-how.show')).toBeVisible({ timeout: 30000 })
    await expect(page.locator('.ph-how-word')).toContainText('How')

    for (const [label, url] of [
      ['Resilience Lab', /\/lab/],
      ['Observatory', /\/observatory/],
      ['Monitors', /\/monitors/],
    ] as const) {
      await page.goto('/')
      await waitIntroReady(page)
      await page.locator('.ph-nav span', { hasText: label }).click()
      await page.waitForURL(url)
    }
  })

  test('hero Monitor CTA reaches the final-frame search', async ({ page }) => {
    await page.goto('/')
    await waitIntroReady(page)
    await page.locator('.ph-cta').click()
    await expect(page.locator('.ph-search input')).toBeVisible({ timeout: 90000 })
  })

  test('no secrets in client html/storage', async ({ page }) => {
    await page.goto('/')
    await waitIntroReady(page)
    const html = await page.content()
    expect(html).not.toMatch(/re_[A-Za-z0-9]{20,}/)
    expect(html).not.toMatch(/SUPABASE_SERVICE_ROLE/)
    const storage = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
    expect(storage).not.toMatch(/re_[A-Za-z0-9]{20,}/)
    expect(storage).not.toMatch(/SUPABASE_SERVICE_ROLE/)
  })
})
