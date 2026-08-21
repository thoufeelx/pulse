import { test, expect } from '@playwright/test'

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
]

for (const vp of VIEWPORTS) {
  test(`layout integrity at ${vp.name}`, async ({ page }) => {
    test.setTimeout(120000)
    await page.setViewportSize({ width: vp.width, height: vp.height })

    for (const path of ['/lab', '/observatory']) {
      await page.goto(path)
      await page.waitForTimeout(800)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, `${path} horizontal overflow at ${vp.name}: ${overflow}px`).toBeLessThanOrEqual(8)
      await expect(page.locator('.lab-root, .obs-root').first()).toBeVisible()
    }
  })
}
