import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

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

async function runBdata(args: string[], timeoutMs = 300000): Promise<string> {
  const cmd = `bdata ${args.join(' ')}`
  const { stdout, stderr } = await execAsync(cmd, { timeout: timeoutMs, maxBuffer: 50 * 1024 * 1024 })
  if (stderr && !stdout) throw new Error(`bdata error: ${stderr}`)
  return stdout.trim()
}

function parseJsonOutput<T>(stdout: string): T {
  const lines = stdout.split('\n')
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim()
    if (line.startsWith('{') || line.startsWith('[')) {
      try { return JSON.parse(line) } catch { continue }
    }
  }
  throw new Error('No JSON found in bdata output')
}

export async function createScraper(url: string, description: string): Promise<CreateScraperResult> {
  console.log(`[BrightData] Creating scraper for: ${url}`)
  const stdout = await runBdata(['scraper', 'create', `"${url}"`, `"${description}"`, '--json'], 600000)
  const result = parseJsonOutput<CreateScraperResult>(stdout)
  console.log(`[BrightData] Scraper created: ${result.collector_id}`)
  return result
}

export async function runScraper(collectorId: string, url: string): Promise<ScraperRunResult[]> {
  console.log(`[BrightData] Running scraper ${collectorId} on: ${url}`)
  // Under load Bright Data can switch a realtime scrape to batch mode, which
  // legitimately takes minutes — give it generous room.
  const stdout = await runBdata(['scraper', 'run', collectorId, `"${url}"`, '--json'], 900000)
  const result = parseJsonOutput<ScraperRunResult[] | ScraperRunResult>(stdout)
  const items = Array.isArray(result) ? result : [result]
  console.log(`[BrightData] Got ${items.length} results`)
  return items
}

export async function healScraper(collectorId: string, description: string): Promise<{ status: string; message?: string }> {
  console.log(`[BrightData] Healing scraper ${collectorId}: ${description}`)
  // Bright Data runs one repair per collector at a time — an interrupted heal
  // leaves a server-side job that answers 409 for a while. Retry through it.
  //
  // --auto-approve --auto-save: the AI repair pauses at an approval gate where
  // the regenerated code must be ACCEPTED (via API) before it is assigned.
  // Without these flags the CLI stalls at the gate forever, so PULSE accepts
  // the healed code programmatically and polls through to done.
  const MAX_ATTEMPTS = 3
  const RETRY_DELAY_MS = 45_000
  const HEAL_TIMEOUT_MS = 900_000 // full AI repair can legitimately take 10+ minutes
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const stdout = await runBdata(
        ['scraper', 'heal', collectorId, `"${description}"`, '--auto-approve', '--auto-save', '--json'],
        HEAL_TIMEOUT_MS
      )
      return parseJsonOutput(stdout)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      const busy = /refactor job is still in progress|status:?\s*409/i.test(msg)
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
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
    }
  }
  throw new Error('Heal retries exhausted')
}

export async function approveScraper(collectorId: string, reject = false): Promise<{ status: string }> {
  const args = ['scraper', 'approve', collectorId, '--json']
  if (reject) args.push('--reject')
  console.log(`[BrightData] ${reject ? 'Rejecting' : 'Approving'} scraper ${collectorId}`)
  const stdout = await runBdata(args)
  return parseJsonOutput(stdout)
}

export function isBrightDataConfigured(): boolean {
  return !!process.env.BRIGHTDATA_API_KEY
}
