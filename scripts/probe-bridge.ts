import { chromium } from '@playwright/test'

const BASE = process.env.PROBE_URL || 'http://localhost:3000'

async function main() {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await page.goto(BASE + '/')
  await page.locator('[data-testid="loading-screen"]').waitFor({ state: 'detached', timeout: 90000 })
  await page.evaluate(() => {
    const max = document.documentElement.scrollHeight - window.innerHeight
    window.scrollTo(0, max * 0.565)
  })
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(500)
    const info = await page.evaluate(() => {
      const b = document.querySelector('.ph-bridge')
      const inner = document.querySelector('.ph-bridge > div')
      return {
        y: Math.round(window.scrollY),
        bridgeExists: !!b,
        innerCls: inner ? (inner as HTMLElement).className : null,
        opacity: inner ? getComputedStyle(inner as HTMLElement).opacity : null,
        cols: !!document.querySelector('.ph-bridge-cols'),
        rect: b ? JSON.parse(JSON.stringify(b.getBoundingClientRect())) : null,
        leftColX: document.querySelector('.ph-bridge-col')?.getBoundingClientRect().left ?? null,
        rightColRight: document.querySelector('.ph-bridge-col.right')?.getBoundingClientRect().right ?? null,
      }
    })
    console.log(i, JSON.stringify(info))
  }
  await page.screenshot({ path: 'shots/13-bridge-debug.png' })
  await browser.close()
}

main()
