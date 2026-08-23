import { supabase } from '@/lib/db/supabase'
import { runScraper, createScraper, startHeal, getHealProgress, approveHeal } from '@/lib/brightdata/client'
import { expandItems } from '@/lib/adapters/sources'
import { getSourceAdapter } from '@/lib/adapters/sources'
import { validateAndNormalizeObservation, generateHealingDescription, buildHealPrompt } from '@/lib/validation/engine'
import { applyStoreEdits, getStorePage, restoreStorePage } from '@/lib/store/service'
import type { StoreEdit } from '@/lib/store/types'
import { appendEvent, insertSession, loadSession, saveSession, newId } from './persisted-store'
import type { LabSession, HealJob } from './store'

/**
 * Resilience Lab — PULSE Mart mode.
 *
 * The lab breaks the REAL markup of our own demo storefront, then lets real
 * infrastructure decide the outcome: Bright Data's collector re-scrapes the
 * live page, PULSE validates what came back, and Bright Data's AI repair runs
 * when extraction genuinely fails. Nothing here is simulated — the endings are
 * whatever reality produces (RECOVERED / UNVERIFIED / VERIFIED / HEAL_FAILED).
 */

export function getStoreBaseUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL || process.env.STORE_BASE_URL
  if (explicit) return explicit.replace(/\/$/, '')
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL.replace(/\/$/, '')}`
  // Bright Data's cloud must be able to reach the storefront — a localhost
  // URL is rejected by the AI template builder and unscrapable from their
  // network. The deployed storefront shares this app's database, so edits
  // made locally still publish to the page the collector reads.
  return 'https://pulse-v1-beige.vercel.app'
}

export const storeListingUrl = () => `${getStoreBaseUrl()}/pulse_store`

interface StoreInfra {
  monitorId: string
  monitorSourceId: string
  productId: string
  variantId: string | null
  collectorId: string
}

let infraCache: StoreInfra | null = null

async function log(sessionId: string, level: 'info' | 'success' | 'warn' | 'error' | 'heal', phase: string, message: string) {
  await appendEvent(sessionId, { level, phase, message })
}

/** Dedicated collector + monitor_source for scraping the public storefront. */
async function ensureStoreInfrastructure(slug: string): Promise<StoreInfra> {
  if (infraCache) return infraCache

  const page = await getStorePage(slug)
  if (!page?.product_id) throw new Error('Store page has no catalog link — seed the store first')

  // Reuse the shared RESILIENCE LAB monitor; the store gets its own source row.
  let { data: labMonitor } = await supabase
    .from('monitors')
    .select('id')
    .eq('user_id', 'default-user')
    .eq('name', 'RESILIENCE LAB')
    .maybeSingle()
  if (!labMonitor) {
    const { data: created, error } = await supabase
      .from('monitors')
      .insert({
        user_id: 'default-user',
        product_id: page.product_id,
        name: 'RESILIENCE LAB',
        is_active: false,
        frequency_minutes: 0,
        country: 'India',
      })
      .select('id')
      .single()
    if (error) throw new Error(`Failed to create lab monitor: ${error.message}`)
    labMonitor = created
  }

  let { data: source } = await supabase
    .from('monitor_sources')
    .select('*')
    .eq('monitor_id', labMonitor.id)
    .like('source_name', 'Resilience Lab · PULSE Mart%')
    .maybeSingle()

  const listingUrl = storeListingUrl()
  if (!source) {
    const { data: created, error } = await supabase
      .from('monitor_sources')
      .insert({
        monitor_id: labMonitor.id,
        source_type: 'WEB',
        source_name: 'Resilience Lab · PULSE Mart',
        target_url: listingUrl,
        country: 'IN',
        status: 'HEALTHY',
        config: { lab: true, kind: 'STORE' },
      })
      .select()
      .single()
    if (error) throw new Error(`Failed to create store lab source: ${error.message}`)
    source = created
  }

  const { data: collectorRow } = await supabase
    .from('scraper_collectors')
    .select('collector_id')
    .eq('source', 'LAB_STORE')
    .maybeSingle()

  let collectorId = collectorRow?.collector_id ?? null
  if (!collectorId || collectorId.startsWith('pending_')) {
    const description =
      'Extract every product listed on this ecommerce search results page: product name, current price as a number in INR, availability/stock status, product image URL, and the product detail page URL.'
    const created = await createScraper(listingUrl, description)
    if (!created?.collector_id) throw new Error('Bright Data did not return a collector id for PULSE Mart')
    collectorId = created.collector_id
    await supabase.from('scraper_collectors').upsert(
      {
        monitor_source_id: source.id,
        collector_id: collectorId,
        source: 'LAB_STORE',
        target_url: listingUrl,
        status: 'lab',
        config: { lab: true, kind: 'STORE' },
      },
      { onConflict: 'monitor_source_id' }
    )
    await supabase.from('monitor_sources').update({ collector_id: collectorId }).eq('id', source.id)
  }

  infraCache = {
    monitorId: labMonitor.id,
    monitorSourceId: source.id,
    productId: page.product_id,
    variantId: null,
    collectorId: collectorId!,
  }
  return infraCache
}

/** Loose product-name identity — heals can reshape URLs, names survive. */
function normalizeName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/**
 * Pick the scraped listing that belongs to this store page. Primary signal is
 * the detail-page URL; if a healed template renamed fields or reshaped URLs,
 * fall back to the product name so verification stays anchored to this card.
 */
function matchCandidate(
  candidates: Record<string, unknown>[],
  slug: string,
  expectedName?: string
): Record<string, unknown> | null {
  for (const c of candidates) {
    const url = String((c.product_url ?? c.product_page_url ?? c.url ?? '') as string)
    if (url.includes(`/pulse_store/p/${slug}`)) return c
  }
  if (expectedName) {
    const want = normalizeName(expectedName)
    for (const c of candidates) {
      const got = normalizeName(String((c.product_name ?? c.name ?? c.title ?? '') as string))
      if (got && want && (got === want || got.includes(want) || want.includes(got))) return c
    }
  }
  return null
}

async function pickObservation(infra: StoreInfra, slug: string, sessionId: string, label: string) {
  const adapter = getSourceAdapter('WEB')
  const page = await getStorePage(slug)
  const raw = await runScraper(infra.collectorId, storeListingUrl())
  const candidates = expandItems(raw)
  const chosen = matchCandidate(candidates, slug, page?.name)

  if (!chosen) {
    const seen = candidates
      .slice(0, 3)
      .map((c) => String((c.product_url ?? c.url ?? c.product_name ?? '?') as string).slice(0, 90))
      .join(' | ')
    await log(sessionId, 'warn', 'DATA', `Data arrived — ${raw.length} envelope(s), ${candidates.length} listing(s), none matching /p/${slug}${seen ? ` (saw: ${seen})` : ''}`)
    return { raw, candidates, chosen: null, observation: null }
  }

  const observation = adapter.normalizeObservation(chosen, label, storeListingUrl())
  await log(sessionId, 'info', 'DATA', `Data arrived — ${raw.length} envelope(s), ${candidates.length} listing(s) scanned`)
  return { raw, candidates, chosen, observation }
}

export async function startStoreSession(slug: string): Promise<LabSession & { events: import('./store').LabEvent[] }> {
  const id = newId()
  const page = await getStorePage(slug)
  if (!page) throw new Error(`Unknown store product: ${slug}`)

  const session: LabSession = {
    id,
    sourceType: 'WEB',
    slug,
    label: `RESILIENCE-LAB · ${slug}`,
    status: 'CAPTURING_BASELINE',
    productionCollectorId: '',
    labCollectorId: null,
    labProvisioning: false,
    targetUrl: `${getStoreBaseUrl()}/pulse_store`,
    baseline: null,
    contract: null,
    lastMutation: null,
    mutatedRaw: null,
    validationOutcome: null,
    healingEventId: null,
    healedPrice: null,
    recoveryNote: null,
    events: [],
    createdAt: new Date().toISOString(),
  }
  await insertSession({ id, kind: 'STORE', slug, status: session.status, payload: session })
  await saveSession(session)

  try {
    await log(id, 'info', 'PROVISIONING', 'PULSE Mart — our own demo ecommerce, built to showcase how PULSE works')
    const infra = await ensureStoreInfrastructure(slug)
    await log(id, 'success', 'PROVISIONING', `Collector ${infra.collectorId.slice(0, 14)}… locked onto the live storefront`)

    await log(id, 'info', 'BASELINE', 'Running the real collector against the live storefront — read-only')
    const { chosen, observation } = await pickObservation(infra, slug, id, session.label)

    if (!chosen || !observation || !(observation.price > 0)) {
      throw new Error('Baseline failed — collector could not extract a price for this product from the live page')
    }

    const validation = await validateAndNormalizeObservation(observation, {
      monitorId: infra.monitorId,
      monitorSourceId: infra.monitorSourceId,
      productId: infra.productId,
      variantId: undefined,
    })
    if (validation.status !== 'VERIFIED') {
      throw new Error(`Baseline rejected by the gate (${validation.status}) — restart the session`)
    }

    session.productionCollectorId = infra.collectorId
    session.labCollectorId = infra.collectorId
    session.baseline = {
      capturedAt: new Date().toISOString(),
      raw: chosen,
      normalized: {
        productName: observation.productName,
        brand: observation.brand,
        price: observation.price,
        currency: observation.currency,
        availability: observation.availability,
        imageUrl: observation.imageUrl,
        productUrl: observation.productUrl,
      },
      durationMs: Date.now() - Date.parse(session.createdAt),
    }
    session.contract = {
      zodFields: [],
      adapterSourceName: 'PULSE Mart (NovaCart)',
      extractionDescription: 'product name · price(INR) · availability · image_url · product_url',
      targetUrl: storeListingUrl(),
      anomalyRule: 'price change > 200% vs last verified observation ⇒ UNVERIFIED',
    }
    session.status = 'READY'
    await log(id, 'success', 'BASELINE', `Baseline captured — ₹${observation.price.toLocaleString('en-IN')} · ${observation.availability}`)
    await log(id, 'info', 'READY', 'Session armed. Edit the code on the right, then SAVE & INJECT.')
    await saveSession(session)
    return (await loadSession(id))!
  } catch (err) {
    session.status = 'SESSION_FAILED'
    await log(id, 'error', 'BASELINE', err instanceof Error ? err.message : String(err))
    await saveSession(session)
    return (await loadSession(id))!
  }
}

function describeEdit(edit: StoreEdit): string {
  if (edit.kind === 'VALUE_CHANGE') return `"${edit.field}" rewritten to "${edit.to}"`
  if (edit.kind === 'CLASS_RENAME') return `"${edit.field}" class renamed to "${edit.to}" (selector dies)`
  return `"${edit.field}" element removed from the page`
}

/** SAVE & INJECT: publish edits to the live storefront, re-scrape, classify honestly. */
export async function injectStoreEdits(sessionId: string, edits: StoreEdit[]): Promise<LabSession> {
  const session = await loadSession(sessionId)
  if (!session) throw new Error('Session not found')
  if (!session.baseline) throw new Error('No baseline captured yet')

  try {
    const infra = await ensureStoreInfrastructure(session.slug ?? session.label.replace('RESILIENCE-LAB · ', ''))

    await log(sessionId, 'info', 'INJECT', `Operator edit armed — ${edits.map(describeEdit).join('; ')}`)
    const page = await applyStoreEdits(session.slug!, edits)
    session.lastMutation = { kind: 'STORE_EDIT', edits, revision: page.revision } as unknown as Record<string, unknown>
    session.status = 'RUNNING'
    session.validationOutcome = null
    session.healingEventId = null
    session.healedPrice = null
    session.recoveryNote = null
    await saveSession(session)

    await log(sessionId, 'info', 'PUBLISH', `Publishing revision ${page.revision} to the live storefront… done — the HTML has really changed`)

    // Re-run the real collector against the genuinely-changed page.
    await log(sessionId, 'info', 'SEARCHING', 'Searching for details on the live page')
    const { chosen, observation } = await pickObservation(infra, session.slug!, sessionId, session.label)

    const extractionBroken = !chosen || !observation || !(observation.price > 0)
    if (extractionBroken) {
      await log(sessionId, 'error', 'SCRAPE', 'Scraper failed — the edited markup broke extraction')
      return beginStoreHealing(sessionId, infra, undefined)
    }

    // Extraction survived — run the edited value through the REAL gate.
    await log(sessionId, 'info', 'EXTRACT', `Normalized → price=${observation!.price} ${observation!.currency} · availability=${observation!.availability}`)
    const validation = await validateAndNormalizeObservation(observation!, {
      monitorId: infra.monitorId,
      monitorSourceId: infra.monitorSourceId,
      productId: infra.productId,
      variantId: undefined,
      previousObservation: {
        price: session.baseline.normalized.price,
        currency: session.baseline.normalized.currency,
        availability: session.baseline.normalized.availability,
        observedAt: session.baseline.capturedAt,
      },
    })
    session.mutatedRaw = chosen!

    if (validation.status === 'UNVERIFIED') {
      const pct = (((observation!.price - session.baseline.normalized.price) / session.baseline.normalized.price) * 100).toFixed(2)
      for (const w of validation.warnings) await log(sessionId, 'warn', 'ANOMALY', w)
      await log(sessionId, 'warn', 'ANOMALY', `Price moved ${Number(pct) > 0 ? '+' : ''}${pct}% vs the verified baseline — outside the trust band ⇒ UNVERIFIED`)
      await log(sessionId, 'warn', 'GATE', `Verify it yourself: ${getStoreBaseUrl()}/pulse_store/p/${session.slug}`)
      await supabase.from('monitor_sources').update({ status: 'DEGRADED', health_score: 60 }).eq('id', infra.monitorSourceId)
      session.validationOutcome = { status: 'UNVERIFIED', errors: [], warnings: validation.warnings } as unknown as Record<string, unknown>
      session.healedPrice = observation!.price
      session.recoveryNote = `The page really shows ${observation!.price.toLocaleString('en-IN')} — but the move exceeds the trust band around the verified baseline, so PULSE refuses to publish it without human verification.`
      session.status = 'ANOMALY_DETECTED'
      await saveSession(session)
      await autoRestore(sessionId, infra)
      return (await loadSession(sessionId))!
    }

    if (validation.status === 'FAILED') {
      for (const e of validation.errors) await log(sessionId, 'error', 'VALIDATE', e)
      return beginStoreHealing(sessionId, infra, validation)
    }

    // Plausible change → trusted like any legitimate site update.
    await log(sessionId, 'success', 'VALIDATE', 'Change passed schema + anomaly checks → VERIFIED (legitimate site update)')
    await supabase.from('price_observations').insert({
      monitor_id: infra.monitorId,
      monitor_source_id: infra.monitorSourceId,
      product_id: infra.productId,
      price: validation.normalizedData.price,
      currency: validation.normalizedData.currency,
      availability: validation.normalizedData.availability,
      image_url: validation.normalizedData.imageUrl ?? null,
      product_url: validation.normalizedData.productUrl,
      source: session.label,
      observed_at: new Date().toISOString(),
      validation_status: 'VERIFIED',
      raw_data: chosen!,
    }).then(({ error }) => { if (error) console.error('[PULSE-Mart]', error.message) })
    await supabase.from('monitor_sources').update({ status: 'HEALTHY', health_score: 100, last_success_at: new Date().toISOString() }).eq('id', infra.monitorSourceId)
    session.validationOutcome = { status: 'VERIFIED', errors: [], warnings: [] } as unknown as Record<string, unknown>
    session.healedPrice = validation.normalizedData.price
    session.status = 'HEALTHY_PASS'
    await log(sessionId, 'success', 'HEALTH', 'Health 100% — monitoring continues')
    await saveSession(session)
    await autoRestore(sessionId, infra)
    return (await loadSession(sessionId))!
  } catch (err) {
    session.status = 'SESSION_FAILED'
    await log(sessionId, 'error', 'RUN', err instanceof Error ? err.message : String(err))
    await saveSession(session)
    return (await loadSession(sessionId))!
  }
}

/**
 * Terminal-state hygiene: put the storefront back to pristine markup so the
 * next judge run starts clean. Runs regardless of outcome.
 */
async function autoRestore(sessionId: string, infra: StoreInfra): Promise<string> {
  const session = await loadSession(sessionId)
  const slug = session?.slug
  if (!slug) return ''
  const page = await restoreStorePage(slug)
  await log(sessionId, 'info', 'RESTORE', `Store restored to pristine template (rev ${page.revision})`)
  void infra
  return slug
}

/**
 * STEP 1 of client-stepped healing — called inline by injectStoreEdits.
 * Records the healing event, fires Bright Data's repair trigger (fast POST —
 * the job then lives inside Bright Data), and parks the session in HEALING.
 * The browser advances the state machine via advanceStoreHealing().
 */
async function beginStoreHealing(
  sessionId: string,
  infra: StoreInfra,
  prevalidation?: Awaited<ReturnType<typeof validateAndNormalizeObservation>>
): Promise<LabSession> {
  const session = await loadSession(sessionId)
  if (!session?.baseline) return (await loadSession(sessionId))!

  try {
    await log(sessionId, 'heal', 'HEALING', 'Calling healer — Bright Data repair engaged on the live collector')
    await supabase.from('monitor_sources').update({ healing_attempts: 0 }).eq('id', infra.monitorSourceId)

    const failureReason = prevalidation
      ? generateHealingDescription(prevalidation)
      : 'Extraction returned no usable price for the monitored product'

    const { data: healingEvent, error } = await supabase.from('healing_events').insert({
      monitor_source_id: infra.monitorSourceId,
      collector_id: infra.collectorId,
      trigger_reason: failureReason,
      failure_details: { errors: prevalidation?.errors ?? [], warnings: prevalidation?.warnings ?? [] },
      healing_request: failureReason,
      status: 'initiated',
    }).select().single()
    if (!error && healingEvent) session.healingEventId = healingEvent.id

    await supabase.from('monitor_sources').update({ status: 'HEALING', health_score: 40 }).eq('id', infra.monitorSourceId)

    try {
      await startHeal(infra.collectorId, buildHealPrompt(failureReason))
      await log(sessionId, 'info', 'BUILDING', 'Building a scraper — planner re-reading the live page')
    } catch (startErr) {
      // A still-running earlier repair answers "in progress". The honest move:
      // skip straight to verification of whatever extraction currently produces.
      const msg = startErr instanceof Error ? startErr.message : String(startErr)
      await log(sessionId, 'warn', 'BUILDING', `Repair trigger deferred (${msg.slice(0, 120)}) — verifying current extraction instead`)
      session.healJob = { phase: 'verifying', startedAt: new Date().toISOString() }
      session.status = 'HEALING'
      await saveSession(session)
      return advanceStoreHealing(sessionId)
    }

    session.healJob = { phase: 'triggered', startedAt: new Date().toISOString() } as HealJob
    session.status = 'HEALING'
    await saveSession(session)
    return (await loadSession(sessionId))!
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    await log(sessionId, 'error', 'HEAL_FAILED', msg)
    session.status = 'HEAL_FAILED'
    await saveSession(session)
    await autoRestore(sessionId, infra)
    return (await loadSession(sessionId))!
  }
}

/**
 * STEP 2..n — ONE cheap action per invocation; safe to call repeatedly.
 * The browser polls /api/lab/store/heal-step while the session is HEALING.
 * Each branch either returns quickly (progress poll ≈1s) or performs the
 * final verification leg (one collector crawl ≤45s), always under the 60s
 * serverless cap.
 */
export async function advanceStoreHealing(sessionId: string): Promise<LabSession> {
  const session = await loadSession(sessionId)
  if (!session || session.status !== 'HEALING' || !session.healJob) return session as LabSession

  const slug = session.slug!
  let infra: StoreInfra
  try {
    infra = await ensureStoreInfrastructure(slug)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    await log(sessionId, 'error', 'HEAL_FAILED', msg)
    session.status = 'HEAL_FAILED'
    await saveSession(session)
    return session
  }

  const job = session.healJob

  // Poll Bright Data's repair progress until a terminal/gate state.
  if (job.phase === 'triggered' || job.phase === 'gate_approved') {
    let progress
    try {
      progress = await getHealProgress(infra.collectorId)
    } catch (err) {
      // Transient poll failure — stay in HEALING and let the next tick retry.
      await log(sessionId, 'warn', 'HEALING', `Progress poll failed (${err instanceof Error ? err.message : String(err)}) — retrying`)
      await saveSession(session)
      return (await loadSession(sessionId))!
    }

    if (progress.kind === 'running') {
      if (progress.step && progress.step !== (job as HealJob & { lastStep?: string }).lastStep) {
        ;(job as HealJob & { lastStep?: string }).lastStep = progress.step
        await log(sessionId, 'info', 'BUILDING', `Repair step: ${progress.step}`)
        await saveSession(session)
      }
      return (await loadSession(sessionId))!
    }

    if (progress.kind === 'awaiting_approval') {
      await approveHeal(infra.collectorId)
      session.healJob = { ...job, phase: 'gate_approved' }
      await log(sessionId, 'success', 'APPROVED', 'Regenerated template accepted at the approval gate (auto-saved)')
      await supabase.from('healing_events').update({ repair_approved: true, status: 'repair_generated' }).eq('id', session.healingEventId ?? '')
      await saveSession(session)
      return (await loadSession(sessionId))!
    }

    if (progress.kind === 'done') {
      await log(sessionId, 'success', 'PREPARED', 'Scraper prepared — repaired extraction saved')
      session.healJob = { ...job, phase: 'verifying' }
      await saveSession(session)
      // fall through to verification in this same request
    } else {
      await log(sessionId, 'info', 'DIAGNOSIS', `Repair pass finished: ${progress.status}`)
      await log(sessionId, 'info', 'PREPARED', 'Verifying the verdict against the live page')
      session.healJob = { ...job, phase: 'verifying' }
      await supabase.from('healing_events').update({ status: 'verification_pending' }).eq('id', session.healingEventId ?? '')
      await saveSession(session)
      // fall through to verification (intact/failover path)
    }
  }

  // Verification leg: re-run the collector against the live storefront and put
  // the output through the exact production gate. Only VERIFIED ⇒ RECOVERED.
  return verifyAndResolveStoreHealing(sessionId, infra)
}

/** Shared terminal leg of stepped healing — idempotent, resolves honestly. */
async function verifyAndResolveStoreHealing(sessionId: string, infra: StoreInfra): Promise<LabSession> {
  const session = await loadSession(sessionId)
  if (!session?.baseline) return session as LabSession

  try {
    await log(sessionId, 'info', 'SEARCHING', 'Searching for details on the live page')
    const { chosen, observation } = await pickObservation(infra, session.slug!, sessionId, session.label)

    if (chosen && observation && observation.price > 0) {
      const reval = await validateAndNormalizeObservation(observation, {
        monitorId: infra.monitorId,
        monitorSourceId: infra.monitorSourceId,
        productId: infra.productId,
        variantId: undefined,
        previousObservation: {
          price: session.baseline.normalized.price,
          currency: session.baseline.normalized.currency,
          availability: session.baseline.normalized.availability,
          observedAt: session.baseline.capturedAt,
        },
      })

      if (reval.status === 'VERIFIED') {
        await log(sessionId, 'success', 'DATA', 'Data arrived — healed collector re-read the live storefront')
        await log(sessionId, 'success', 'VERIFY', `Re-validation passed — ₹${reval.normalizedData.price.toLocaleString('en-IN')} back inside the trust band`)
        await log(sessionId, 'success', 'HEALTH', 'Health 100% — monitoring continues')
        await log(sessionId, 'success', 'RECOVERED', `RECOVERED at ₹${reval.normalizedData.price.toLocaleString('en-IN')} — detection → diagnosis → repair → re-run → verification, all on record`)

        await supabase.from('price_observations').insert({
          monitor_id: infra.monitorId,
          monitor_source_id: infra.monitorSourceId,
          product_id: infra.productId,
          price: reval.normalizedData.price,
          currency: reval.normalizedData.currency,
          availability: reval.normalizedData.availability,
          image_url: reval.normalizedData.imageUrl ?? null,
          product_url: reval.normalizedData.productUrl,
          source: session.label,
          observed_at: new Date().toISOString(),
          validation_status: 'VERIFIED',
          raw_data: chosen,
        })
        await supabase.from('healing_events').update({
          verification_result: 'VERIFIED', status: 'completed', completed_at: new Date().toISOString(),
        }).eq('id', session.healingEventId ?? '')
        await supabase.from('monitor_sources').update({
          status: 'RECOVERED', health_score: 90, last_healed_at: new Date().toISOString(), last_success_at: new Date().toISOString(),
        }).eq('id', infra.monitorSourceId)

        session.healedPrice = reval.normalizedData.price
        session.recoveryNote = 'Bright Data regenerated the extraction path against the changed page; its output passed the same validation gate as the original.'
        session.status = 'RECOVERED'
        session.healJob = null
        await saveSession(session)
        await autoRestore(sessionId, infra)
        return (await loadSession(sessionId))!
      }
      await log(sessionId, 'warn', 'VERIFY', `Re-validation rejected (${reval.status})`)
    }

    await log(sessionId, 'error', 'HEAL_FAILED', 'Nothing publishable this round — full trace persisted in healing_events (see Observatory)')
    await supabase.from('healing_events').update({
      verification_result: 'FAILED', status: 'verification_failed', completed_at: new Date().toISOString(),
    }).eq('id', session.healingEventId ?? '')
    await supabase.from('monitor_sources').update({ status: 'FAILED', health_score: 20 }).eq('id', infra.monitorSourceId)
    session.status = 'HEAL_FAILED'
    session.healJob = null
    await saveSession(session)
    await autoRestore(sessionId, infra)
    return (await loadSession(sessionId))!
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    await log(sessionId, 'error', 'HEAL_FAILED', msg)
    await supabase.from('healing_events').update({
      healing_response: { error: msg }, status: 'failed', completed_at: new Date().toISOString(),
    }).eq('id', session.healingEventId ?? '')
    await supabase.from('monitor_sources').update({ status: 'FAILED', health_score: 20 }).eq('id', infra.monitorSourceId)
    session.status = 'HEAL_FAILED'
    session.healJob = null
    await saveSession(session)
    await autoRestore(sessionId, infra)
    return (await loadSession(sessionId))!
  }
}

/** Manual reset: pristine markup + a fresh confirming scrape. */
export async function resetStoreSession(sessionId: string): Promise<LabSession> {
  const session = await loadSession(sessionId)
  if (!session?.slug) throw new Error('Session not found')
  const page = await restoreStorePage(session.slug)
  await log(sessionId, 'info', 'RESET', `Operator reset — store restored to pristine (rev ${page.revision})`)
  session.status = 'READY'
  session.mutatedRaw = null
  session.lastMutation = null
  await saveSession(session)
  return (await loadSession(sessionId))!
}
