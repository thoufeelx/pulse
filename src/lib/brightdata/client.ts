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
  const stdout = await runBdata(['scraper', 'run', collectorId, `"${url}"`, '--json'], 300000)
  const result = parseJsonOutput<ScraperRunResult[] | ScraperRunResult>(stdout)
  const items = Array.isArray(result) ? result : [result]
  console.log(`[BrightData] Got ${items.length} results`)
  return items
}

export async function healScraper(collectorId: string, description: string): Promise<{ status: string; message?: string }> {
  console.log(`[BrightData] Healing scraper ${collectorId}: ${description}`)
  const stdout = await runBdata(['scraper', 'heal', collectorId, `"${description}"`, '--json'], 300000)
  return parseJsonOutput(stdout)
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
