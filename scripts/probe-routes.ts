import { chromium } from '@playwright/test'

const BASE = process.env.PROBE_URL || 'http://localhost:3000'

async function main() {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`) })
  for (const path of ['/monitors', '/lab', '/observatory', '/how-it-works']) {
    const resp = await page.goto(BASE + path)
    console.log(path, '->', resp?.status(), '| title:', await page.title())
    await page.waitForTimeout(400)
  }
  console.log('errors:', JSON.stringify(errors.slice(0, 12), null, 1))
  await browser.close()
}

main()
