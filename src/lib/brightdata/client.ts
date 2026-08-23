/**
 * Bright Data facade — kept on the exact signatures the pipeline was validated
 * against, now backed by direct HTTPS calls (see ./http-client) instead of the
 * `bdata` CLI. Same behavior locally AND on Vercel serverless.
 */
import {
  approveHeal,
  createCollectorAi,
  getHealProgress,
  getTemplateBuildProgress,
  healCollectorFull,
  runCollector,
  startCollectorBuild,
  startHeal,
} from './http-client'

export interface ScraperRunResult {
  product_name: string
  price: { value: number; currency: string; symbol?: string }
  availability: string
  image_url?: string
  product_url?: string
  product_page_url?: string
  [key: string]: unknown
}

export interface CreateScraperResult {
  collector_id: string
  name?: string
  status: string
  view_url?: string
  created_at?: string
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function createScraper(url: string, description: string): Promise<CreateScraperResult> {
  console.log(`[BrightData] Creating scraper for: ${url}`)
  const result = await createCollectorAi(url, description)
  console.log(`[BrightData] Scraper created: ${result.collector_id}`)
  return result
}

export async function runScraper(collectorId: string, url: string): Promise<ScraperRunResult[]> {
  console.log(`[BrightData] Running scraper ${collectorId} on: ${url}`)
  // Under load Bright Data can switch a realtime crawl to batch mode — the
  // client falls back to trigger/poll with a generous local budget.
  const items = await runCollector(collectorId, url)
  console.log(`[BrightData] Got ${items.length} results`)
  return items as ScraperRunResult[]
}

/**
 * Full repair loop: trigger → poll → auto-approve at the gate → poll to done.
 * Bright Data runs one repair per collector at a time — an interrupted heal
 * leaves a server-side job that answers "in progress" for a while; we retry
 * through it.
 */
export async function healScraper(collectorId: string, description: string): Promise<{ status: string; message?: string }> {
  console.log(`[BrightData] Healing scraper ${collectorId}: ${description}`)
  const MAX_ATTEMPTS = 3
  const RETRY_DELAY_MS = 45_000
  const HEAL_TIMEOUT_MS = 900_000 // full AI repair can legitimately take 10+ minutes
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const progress = await healCollectorFull(collectorId, description, HEAL_TIMEOUT_MS)
      return { status: String(progress.status ?? 'done'), message: undefined }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      const busy = /refactor job is still in progress|status:?\s*409|another repair/i.test(msg)
      if (!busy || attempt === MAX_ATTEMPTS) {
        if (busy) {
          throw new Error(
            `Bright Data reports an earlier repair still in progress for ${collectorId} (409). ` +
            'Wait a few minutes and trigger healing again — the collector itself is unchanged.'
          )
        }
        throw err
      }
      console.log(`[BrightData] Heal blocked by in-progress repair job (409) — retry ${attempt}/${MAX_ATTEMPTS - 1} in ${RETRY_DELAY_MS / 1000}s`)
      await sleep(RETRY_DELAY_MS)
    }
  }
  throw new Error('Heal retries exhausted')
}

/** Belt-and-braces acceptance for repairs parked at the approval gate. */
export async function approveScraper(collectorId: string, reject = false): Promise<{ status: string }> {
  if (reject) {
    // Rejection path was CLI-only; keep parity by surfacing it clearly.
    throw new Error('Reject-at-gate is not supported over the HTTP API — let the repair expire instead')
  }
  console.log(`[BrightData] Approving scraper ${collectorId}`)
  await approveHeal(collectorId)
  return { status: 'approved' }
}

/** Stepped-healing primitives used by the Resilience Lab's state machine. */
export { startHeal, getHealProgress, approveHeal }

/** Stepped collector provisioning — one fast trigger, then cheap progress polls. */
export { startCollectorBuild, getTemplateBuildProgress }

export function isBrightDataConfigured(): boolean {
  return !!process.env.BRIGHTDATA_API_KEY
}
