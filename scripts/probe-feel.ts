import { chromium } from '@playwright/test'

const BASE = process.env.PROBE_URL || 'http://localhost:3000'

async function main() {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await page.goto(BASE + '/')
  await page.locator('[data-testid="loading-screen"]').waitFor({ state: 'detached', timeout: 90000 })

  // 1. Wheel flick → sample scrollY to confirm eased glide
  const samples: number[] = []
  await page.mouse.move(960, 540)
  await page.mouse.wheel(0, 3000)
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(120)
    samples.push(await page.evaluate(() => Math.round(window.scrollY)))
  }
  console.log('wheel glide samples:', samples.join(' → '))

  // jump helper
  const jump = (f: number) => page.evaluate((fr) => {
    const max = document.documentElement.scrollHeight - window.innerHeight
    window.scrollTo(0, max * fr)
  }, f)

  // 2. Bridge anchored to screen edges
  await jump(0.565); await page.waitForTimeout(1400)
  await page.screenshot({ path: 'shots/11-bridge-edges.png' })

  // 3. HIW steps bidirectional check: down 01→05 then up should reverse
  const activeAt = async () => {
    const cls = await page.evaluate(() => {
      const el = document.querySelector('.ph-how-step.cur')
      return el ? Array.from(el.parentElement!.children).indexOf(el) : -1
    })
    return cls
  }
  await jump(0.83); await page.waitForTimeout(900)
  const downSeq: number[] = []
  for (const f of [0.84, 0.855, 0.87, 0.885]) {
    await jump(f); await page.waitForTimeout(700); downSeq.push(await activeAt())
  }
  const upSeq: number[] = []
  for (const f of [0.87, 0.855, 0.84]) {
    await jump(f); await page.waitForTimeout(700); upSeq.push(await activeAt())
  }
  console.log('steps down:', downSeq.join(','), '| steps up:', upSeq.join(','))

  // 4. Final frame — no spider
  await jump(0.997); await page.waitForTimeout(1800)
  const spiderCount = await page.locator('.ph-spider-par').count()
  console.log('spider elements on final frame:', spiderCount)
  await page.screenshot({ path: 'shots/12-final-clean.png' })

  // 5. Route content assertions
  for (const [path, sel] of [['/lab', '.lab-title'], ['/observatory', '.obs-title'], ['/how-it-works', '.hiw-title']] as const) {
    await page.goto(BASE + path)
    await page.waitForSelector(sel, { timeout: 30000 })
    console.log(path, 'renders', sel, 'OK')
  }
  await page.goto(BASE + '/monitors')
  await page.waitForTimeout(2500)
  const monitorsText = await page.evaluate(() => document.body.innerText.slice(0, 200).replace(/\n/g, ' | '))
  console.log('/monitors text head:', monitorsText)

  await browser.close()
}

main()
