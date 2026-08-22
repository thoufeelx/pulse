import { chromium } from '@playwright/test'
import fs from 'fs'

const OUT = 'shots'
const BASE = process.env.PROBE_URL || 'http://localhost:3000'

async function main() {
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push(String(e)))

  const t0 = Date.now()
  await page.goto(BASE + '/')
  await page.locator('[data-testid="loading-screen"]').waitFor({ state: 'detached', timeout: 90000 })
  console.log('intro-ready ms:', Date.now() - t0)
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${OUT}/01-top.png` })

  const beats: [string, number][] = [
    ['02-problem', 0.48],
    ['03-bridge', 0.565],
    ['04-detect-heal', 0.7],
    ['05-hiw-step1', 0.828],
    ['06-hiw-step3', 0.858],
    ['07-hiw-step5', 0.888],
    ['08-exit-wall', 0.925],
    ['09-trust', 0.962],
    ['10-final', 0.995],
  ]
  for (const [name, frac] of beats) {
    await page.evaluate((f) => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo(0, max * f)
    }, frac)
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${OUT}/${name}.png` })
    console.log('shot', name)
  }

  console.log('console errors:', JSON.stringify(errors))
  await browser.close()
}

main()
