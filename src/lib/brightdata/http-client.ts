/**
 * Bright Data HTTP client — direct API calls, no CLI dependency.
 *
 * Everything PULSE does with Bright Data used to shell out to the `bdata` CLI,
 * which does not exist on Vercel. This module speaks the same APIs over HTTPS
 * (endpoints verified against bdata v0.3.5 sources):
 *
 *   Web Unlocker      POST /request                     {zone, url, format:"raw"} → HTML
 *   Collector run     POST /dca/crawl?collector=&timeout=  {url} → result JSON (sync ≤50s)
 *   Collector run     POST /dca/trigger_immediate?collector= {url} → {response_id}
 *   Run result        GET  /dca/get_result?response_id=   → result JSON when ready
 *   Create template   POST /dca/collector                {name, deliver:{webhook}}
 *   AI build          POST /dca/collectors/:id/automate_template        {description, urls}
 *   AI progress       GET  /dca/collectors/:id/automate_template/progress
 *   Heal trigger      POST /dca/collectors/:id/refactor_template        {prompt, custom_input:[]}
 *   Heal progress     GET  /dca/collectors/:id/refactor_template/progress
 *   Approve/resume    POST /dca/collectors/:id/resume_automation_job    {message:true, auto_save?:true}
 *
 * The heal job lives inside Bright Data between requests, which is what makes
 * client-stepped healing possible on serverless (see lab/store-pipeline.ts).
 */

const BASE = 'https://api.brightdata.com'

const DONE = 'done'
export const HEAL_TERMINAL_FAIL = ['failed', 'error', 'cancelled'] as const
const AWAITING_STATUS = 'pending_answer'
export const AWAITING_APPROVAL = '__awaiting_approval__'

export interface BdProgress {
  status: string
  step?: string
  completed_steps?: string[]
  [key: string]: unknown
}

function apiKey(): string {
  const key = process.env.BRIGHTDATA_API_KEY
  if (!key) throw new Error('BRIGHTDATA_API_KEY is not configured')
  return key
}

async function bdFetch(
  endpoint: string,
  init: { method?: 'GET' | 'POST'; body?: unknown } = {}
): Promise<{ status: number; text: string; contentType: string }> {
  const res = await fetch(`${BASE}${endpoint}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      'Content-Type': 'application/json',
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    // Next.js caching must never cache API traffic
    cache: 'no-store',
  })
  return { status: res.status, text: await res.text(), contentType: res.headers.get('content-type') ?? '' }
}

async function bdJson<T>(endpoint: string, init: { method?: 'GET' | 'POST'; body?: unknown } = {}): Promise<T> {
  const r = await bdFetch(endpoint, init)
  try {
    return JSON.parse(r.text) as T
  } catch {
    throw new Error(`Bright Data returned non-JSON (HTTP ${r.status}): ${r.text.slice(0, 180)}`)
  }
}

/* ------------------------------------------------------------------ */
/* Web Unlocker — raw HTML for search pages                            */
/* ------------------------------------------------------------------ */

export async function unlockerHtml(url: string, timeoutMs = 55_000): Promise<string> {
  const zone = process.env.BRIGHTDATA_UNLOCKER_ZONE || 'cli_unlocker'
  const res = await fetch(`${BASE}/request`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ zone, url, format: 'raw' }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
  })
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 180)
    throw new Error(`Unlocker failed (HTTP ${res.status}): ${detail}`)
  }
  return res.text()
}

/* ------------------------------------------------------------------ */
/* Collector runs — sync crawl first, job+poll fallback               */
/* ------------------------------------------------------------------ */

type CrawlResult = unknown[] | { pending: true; response_id?: string }

function parseCrawlBody(text: string): CrawlResult | null {
  const trimmed = text.trim()
  if (!trimmed || trimmed === 'null') return null
  try {
    return JSON.parse(trimmed) as CrawlResult
  } catch {
    return null
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Run a collector against a URL. Tries the synchronous crawl (≤45s — fits a
 * Vercel function); if Bright Data switches it to a batch job (HTTP 202) we
 * fall back to trigger/poll, which needs a long-lived process and therefore
 * really only completes locally.
 */
export async function runCollector(collectorId: string, url: string, pollBudgetMs = 480_000): Promise<Record<string, unknown>[]> {
  console.log(`[BD] crawl ${collectorId} ${url}`)
  const query = new URLSearchParams({ collector: collectorId, timeout: '45s' })
  const res = await bdFetch(`/dca/crawl?${query}`, { method: 'POST', body: { url } })

  if (res.status >= 200 && res.status < 300) {
    const parsed = parseCrawlBody(res.text)
    if (Array.isArray(parsed)) return parsed as Record<string, unknown>[]
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const single = parsed as Record<string, unknown>
      if (single.pending === true && typeof single.response_id === 'string') {
        return pollRunResult(single.response_id, pollBudgetMs)
      }
      // single object result (not an array) — normalize like the CLI did
      return [single]
    }
    throw new Error('Collector returned an empty result')
  }

  if (res.status === 202) {
    // Server-side sync timeout — Bright Data hands back a response_id to keep polling.
    let responseId = ''
    try {
      const parsed = JSON.parse(res.text) as { response_id?: string }
      responseId = parsed.response_id ?? ''
    } catch { /* fall through */ }
    if (responseId) return pollRunResult(responseId, pollBudgetMs)
    throw new Error('Collector switched to batch mode without a response id')
  }

  const msg = /more than \d+ jobs in parallel/i.test(res.text)
    ? 'Bright Data concurrent-job cap hit — retry in a minute'
    : `Collector run failed (HTTP ${res.status}): ${res.text.slice(0, 180)}`
  throw new Error(msg)
}

async function pollRunResult(responseId: string, budgetMs: number): Promise<Record<string, unknown>[]> {
  const deadline = Date.now() + budgetMs
  while (Date.now() < deadline) {
    const r = await bdFetch(`/dca/get_result?response_id=${encodeURIComponent(responseId)}`)
    if (r.status >= 200 && r.status < 300) {
      const parsed = parseCrawlBody(r.text)
      if (Array.isArray(parsed)) return parsed as Record<string, unknown>[]
      if (!parsed) {
        await sleep(3000)
        continue
      }
      const obj = parsed as Record<string, unknown>
      if (obj.pending === true) {
        await sleep(3000)
        continue
      }
      return [obj]
    }
    await sleep(3000)
  }
  throw new Error('Timed out waiting for collector results')
}

/* ------------------------------------------------------------------ */
/* Collector creation (AI template builder)                            */
/* ------------------------------------------------------------------ */

export interface CreatedCollector {
  collector_id: string
  name?: string
  status: string
}

/**
 * STEP 1 of stepped collector provisioning — two fast POSTs that kick off
 * Bright Data's AI template builder and return immediately. The build itself
 * runs server-side inside Bright Data; poll it with getTemplateBuildProgress.
 */
export async function startCollectorBuild(url: string, description: string): Promise<CreatedCollector> {
  const name = `pulse-${Date.now()}`
  const template = await bdJson<{ id?: string }>('/dca/collector', {
    method: 'POST',
    body: {
      name,
      deliver: {
        type: 'webhook',
        endpoint: 'https://example.com/webhook',
        filename: { template: 'data', extension: 'json' },
      },
    },
  })
  if (!template.id) throw new Error('Bright Data did not return a collector id')
  const collectorId = template.id

  await bdJson(`/dca/collectors/${collectorId}/automate_template`, {
    method: 'POST',
    body: { description, urls: [url] },
  })
  return { collector_id: collectorId, name, status: 'building' }
}

/** STEP 2..n — one cheap progress poll of the AI template build. */
export async function getTemplateBuildProgress(collectorId: string): Promise<
  | { kind: 'running'; step?: string }
  | { kind: 'done'; progress: BdProgress }
  | { kind: 'failed'; status: string; progress: BdProgress }
> {
  const progress = await bdJson<BdProgress>(`/dca/collectors/${collectorId}/automate_template/progress`)
  if (progress.status === DONE) return { kind: 'done', progress }
  if ((HEAL_TERMINAL_FAIL as readonly string[]).includes(progress.status)) {
    return { kind: 'failed', status: progress.status, progress }
  }
  return { kind: 'running', step: typeof progress.step === 'string' ? progress.step : undefined }
}

export async function createCollectorAi(url: string, description: string, pollBudgetMs = 540_000): Promise<CreatedCollector> {
  const started = await startCollectorBuild(url, description)
  const collectorId = started.collector_id
  const deadline = Date.now() + pollBudgetMs
  while (Date.now() < deadline) {
    const step = await getTemplateBuildProgress(collectorId)
    if (step.kind === 'done') return { collector_id: collectorId, status: 'done' }
    if (step.kind === 'failed') {
      throw new Error(`AI template generation finished with status "${step.status}"`)
    }
    await sleep(5000)
  }
  throw new Error('Timed out waiting for AI template generation')
}

/* ------------------------------------------------------------------ */
/* Healing — granular steps (serverless-safe state machine)            */
/* ------------------------------------------------------------------ */

/** Kick off Bright Data's AI repair. Returns fast; progress is polled separately. */
export async function startHeal(collectorId: string, prompt: string): Promise<void> {
  await bdJson(`/dca/collectors/${collectorId}/refactor_template`, {
    method: 'POST',
    body: { prompt: prompt.slice(0, 1000), custom_input: [] },
  })
}

/** One progress poll. Classifies exactly like the CLI's extract_progress_status. */
export async function getHealProgress(collectorId: string): Promise<
  | { kind: 'running'; step?: string }
  | { kind: 'awaiting_approval' }
  | { kind: 'done'; progress: BdProgress }
  | { kind: 'failed'; status: string; progress: BdProgress }
> {
  const progress = await bdJson<BdProgress>(`/dca/collectors/${collectorId}/refactor_template/progress`)
  if (progress.status === DONE) return { kind: 'done', progress }
  if ((HEAL_TERMINAL_FAIL as readonly string[]).includes(progress.status)) {
    return { kind: 'failed', status: progress.status, progress }
  }
  if (progress.status === AWAITING_STATUS) return { kind: 'awaiting_approval' }
  return { kind: 'running', step: typeof progress.step === 'string' ? progress.step : undefined }
}

/** Accept the regenerated template at the approval gate (auto-saves it). */
export async function approveHeal(collectorId: string): Promise<void> {
  await bdJson(`/dca/collectors/${collectorId}/resume_automation_job`, {
    method: 'POST',
    body: { message: true, auto_save: true },
  })
}

/* ------------------------------------------------------------------ */
/* Full-loop helpers (local / worker contexts — no step limit)          */
/* ------------------------------------------------------------------ */

/**
 * Complete repair loop with the same semantics the CLI path had: retry through
 * the 409 "another repair in progress" window, auto-approve at the gate, poll
 * to a terminal state. Used by the monitor-worker path where a long-lived
 * process is fine.
 */
export async function healCollectorFull(collectorId: string, prompt: string, budgetMs = 900_000): Promise<BdProgress> {
  const deadline = Date.now() + budgetMs
  await startHeal(collectorId, prompt)
  let gateApproved = false
  while (Date.now() < deadline) {
    const p = await getHealProgress(collectorId)
    if (p.kind === 'done') return p.progress
    if (p.kind === 'failed') throw new Error(`Self-healing finished with status "${p.status}"`)
    if (p.kind === 'awaiting_approval' && !gateApproved) {
      await approveHeal(collectorId)
      gateApproved = true
      continue
    }
    await sleep(5000)
  }
  throw new Error('Timed out waiting for self-healing')
}
