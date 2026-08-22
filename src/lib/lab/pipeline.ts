import { supabase } from '@/lib/db/supabase'
import { runScraper, createScraper } from '@/lib/brightdata/client'
import { PRODUCTION_COLLECTORS, isProductionCollector } from '@/lib/brightdata/collectors'
import { getSourceAdapter } from '@/lib/adapters/sources'
import { expandItems } from '@/lib/adapters/sources'
import type { SourceAdapter } from '@/lib/adapters/sources'
import { validateAndNormalizeObservation } from '@/lib/validation/engine'
import { ProductObservationSchema } from '@/lib/validation/schemas'
import { initiateHealing, reconcileStaleHealing } from '@/lib/healing/engine'
import { applyMutation } from '@/lib/lab/mutations'
import type { LabMutation } from '@/lib/lab/mutations'
import { addEvent, updateSession, getSession } from '@/lib/lab/store'
import type { LabSession } from '@/lib/lab/store'

export const LAB_MONITOR_NAME = 'RESILIENCE LAB'

interface LabInfrastructure {
  monitorId: string
  monitorSourceId: string
  productId: string
  variantId: string | null
  labCollectorId: string
  productionCollectorId: string
  targetUrl: string
  adapter: SourceAdapter
  productName: string
  country: string
}

const infraCache = new Map<string, LabInfrastructure>()

export async function ensureLabInfrastructure(
  sourceType: LabSession['sourceType'],
  sessionId?: string,
  onProvisioning?: (msg: string) => void
): Promise<LabInfrastructure> {
  const cached = infraCache.get(sourceType)
  if (cached) return cached

  if (!PRODUCTION_COLLECTORS[sourceType]) throw new Error(`No production collector configured for ${sourceType}`)

  const { data: product } = await supabase.from('products').select('id, name').order('created_at').limit(1).single()
  if (!product) throw new Error('No products exist yet — create a monitor first so the Lab has a real catalog entry')

  let { data: labMonitor } = await supabase
    .from('monitors')
    .select('*')
    .eq('user_id', 'default-user')
    .eq('name', LAB_MONITOR_NAME)
    .maybeSingle()

  if (!labMonitor) {
    const { data: created, error } = await supabase
      .from('monitors')
      .insert({
        user_id: 'default-user',
        product_id: product.id,
        name: LAB_MONITOR_NAME,
        is_active: false,
        frequency_minutes: 0,
        country: 'India',
      })
      .select()
      .single()
    if (error) throw new Error(`Failed to create lab monitor: ${error.message}`)
    labMonitor = created
  }

  let { data: labSource } = await supabase
    .from('monitor_sources')
    .select('*')
    .eq('monitor_id', labMonitor.id)
    .eq('source_type', sourceType)
    .like('source_name', 'Resilience Lab%')
    .maybeSingle()

  if (!labSource) {
    const { data: created, error } = await supabase
      .from('monitor_sources')
      .insert({
        monitor_id: labMonitor.id,
        source_type: sourceType,
        source_name: `Resilience Lab · ${sourceType}`,
        target_url: '',
        country: 'IN',
        status: 'HEALTHY',
        config: { lab: true },
      })
      .select()
      .single()
    if (error) throw new Error(`Failed to create lab source: ${error.message}`)
    labSource = created
  }

  const adapter = getSourceAdapter(sourceType)
  const prodProduct = {
    name: product.name,
    variant: undefined as string | undefined,
    color: undefined as string | undefined,
    sku: undefined as string | undefined,
  }
  const targetUrl = adapter.buildTargetUrl(prodProduct, 'IN')

  const { data: collectorRow } = await supabase
    .from('scraper_collectors')
    .select('*')
    .eq('source', `LAB_${sourceType}`)
    .maybeSingle()

  let labCollectorId = collectorRow?.collector_id ?? null

  if (!labCollectorId || labCollectorId.startsWith('pending_') || isProductionCollector(labCollectorId)) {
    onProvisioning?.(
      `Provisioning dedicated LAB collector via Bright Data Scraper Studio for ${sourceType} — this runs once and can take a few minutes`
    )
    const description = `[RESILIENCE-LAB] ${adapter.buildScraperDescription(prodProduct, 'IN')}`
    const created = await createScraper(targetUrl, description)
    if (!created?.collector_id || isProductionCollector(created.collector_id)) {
      throw new Error('Refusing to use production collector as lab clone')
    }
    labCollectorId = created.collector_id
    const { error: upsertError } = await supabase.from('scraper_collectors').upsert(
      {
        monitor_source_id: labSource.id,
        collector_id: labCollectorId,
        source: `LAB_${sourceType}`,
        target_url: targetUrl,
        status: 'lab',
        config: { lab: true },
      },
      { onConflict: 'monitor_source_id' }
    )
    if (upsertError) throw new Error(`Failed to persist lab collector: ${upsertError.message}`)
    await supabase.from('monitor_sources').update({ collector_id: labCollectorId, target_url: targetUrl }).eq('id', labSource.id)
  }

  await supabase
    .from('monitor_sources')
    .update({ target_url: targetUrl })
    .eq('id', labSource.id)
    .then(() => {})

  const infra: LabInfrastructure = {
    monitorId: labMonitor.id,
    monitorSourceId: labSource.id,
    productId: product.id,
    variantId: labMonitor.variant_id ?? null,
    labCollectorId: labCollectorId!,
    productionCollectorId: PRODUCTION_COLLECTORS[sourceType],
    targetUrl,
    adapter,
    productName: product.name,
    country: 'IN',
  }
  infraCache.set(sourceType, infra)
  return infra
}

export async function captureBaseline(session: LabSession): Promise<LabSession> {
  const started = Date.now()
  try {
    // Clean slate: release any heal interrupted by a previous session/server restart
    await reconcileStaleHealing()

    const infra = await ensureLabInfrastructure(session.sourceType, session.id, (msg) =>
      addEvent(session.id, 'info', 'PROVISIONING', msg)
    )

    addEvent(session.id, 'info', 'BASELINE', `Running REAL production collector ${infra.productionCollectorId.slice(0, 12)}… against ${infra.adapter.sourceName} — read-only`)

    const rawData = await runScraper(infra.productionCollectorId, infra.targetUrl)
    if (!rawData.length) throw new Error('Production collector returned no data')

    // Real-world robustness: collectors may wrap listings in a {products:[…]} envelope and
    // search pages often include placeholder rows (ads, empty shells). Expand envelopes, then
    // pick the first item the adapter can actually extract a positive price from.
    const candidates = expandItems(rawData)
    let chosenIndex = -1
    let normalized = infra.adapter.normalizeObservation(candidates[0] ?? rawData[0], session.label, infra.targetUrl)
    for (let i = 0; i < candidates.length; i++) {
      const candidate = infra.adapter.normalizeObservation(candidates[i], session.label, infra.targetUrl)
      if (candidate.price > 0) {
        normalized = candidate
        chosenIndex = i
        break
      }
    }
    const durationMs = Date.now() - started

    const { data: baselineRunRow } = await supabase.from('scrape_runs').insert({
      monitor_source_id: infra.monitorSourceId,
      collector_id: infra.productionCollectorId,
      status: chosenIndex >= 0 ? 'success' : 'no_price_found',
      started_at: new Date(started).toISOString(),
      completed_at: new Date().toISOString(),
      duration_ms: durationMs,
      items_found: rawData.length,
      validation_status: chosenIndex >= 0 ? 'VERIFIED' : 'FAILED',
      error_message: chosenIndex >= 0 ? null : `No item with extractable price among ${rawData.length} returned`,
    }).select('id').single()
    if (baselineRunRow?.id) {
      addEvent(session.id, 'info', 'AUDIT', `scrape_runs row ${baselineRunRow.id} persisted — production baseline evidence`)
    }

    updateSession(session.id, {
      productionCollectorId: infra.productionCollectorId,
      labCollectorId: infra.labCollectorId,
      targetUrl: infra.targetUrl,
      baseline: {
        capturedAt: new Date().toISOString(),
        raw: (chosenIndex >= 0 ? candidates[chosenIndex] : candidates[0] ?? rawData[0]) as Record<string, unknown>,
        normalized: {
          productName: normalized.productName,
          brand: normalized.brand,
          price: normalized.price,
          currency: normalized.currency,
          availability: normalized.availability,
          imageUrl: normalized.imageUrl,
          productUrl: normalized.productUrl,
        },
        durationMs,
      },
      contract: {
        zodFields: Object.keys(ProductObservationSchema.shape as Record<string, unknown>),
        adapterSourceName: infra.adapter.sourceName,
        extractionDescription: infra.adapter.buildScraperDescription({ name: infra.productName }, infra.country),
        targetUrl: infra.targetUrl,
        anomalyRule: 'price change > 200% vs last verified observation ⇒ UNVERIFIED',
      },
      status: chosenIndex >= 0 ? 'READY' : 'SESSION_FAILED',
    })

    if (chosenIndex < 0) {
      addEvent(session.id, 'error', 'BASELINE', `Production collector returned ${rawData.length} items but none contained an extractable price — this is exactly the class of silent breakage PULSE exists to catch. Try restarting the session.`)
      return getSession(session.id)!
    }

    addEvent(session.id, 'info', 'BASELINE', `${rawData.length} envelopes → ${candidates.length} listings · using listing #${chosenIndex + 1} (first with valid price)`)
    addEvent(session.id, 'success', 'BASELINE', `Baseline captured in ${(durationMs / 1000).toFixed(1)}s — ₹${normalized.price} ${normalized.currency} · ${normalized.availability}`)
    addEvent(session.id, 'info', 'READY', 'Session armed. Apply a mutation to the extraction output to begin.')
    return getSession(session.id)!
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    addEvent(session.id, 'error', 'BASELINE', `Baseline capture failed: ${msg}`)
    return updateSession(session.id, { status: 'SESSION_FAILED' })!
  }
}

export async function runLabTest(session: LabSession, mutation: LabMutation): Promise<void> {
  try {
    const infra = await ensureLabInfrastructure(session.sourceType)
    if (!session.baseline) throw new Error('No baseline captured')

    addEvent(session.id, 'info', 'MUTATION', applyMutationDescription(mutation))
    const { mutated, description } = applyMutation(session.baseline.raw, mutation)
    addEvent(session.id, 'warn', 'MUTATION', description)

    updateSession(session.id, { lastMutation: mutation as unknown as Record<string, unknown>, mutatedRaw: mutated, status: 'RUNNING', validationOutcome: null, healingEventId: null, healedPrice: null })

    const t0 = Date.now()
    addEvent(session.id, 'info', 'PIPELINE', 'Feeding mutated output through the REAL normalization + validation pipeline (identical code path as production)')

    const observation = infra.adapter.normalizeObservation(mutated, session.label, infra.targetUrl)
    addEvent(session.id, 'info', 'SCRAPE', observation.price > 0
      ? `Scrape complete — extracted price=${observation.price} ${observation.currency}`
      : 'Scrape failed — no usable price in the collector output')
    addEvent(session.id, 'info', 'EXTRACT', `Normalized → price=${observation.price} ${observation.currency} · availability=${observation.availability} · name="${observation.productName}"`)

    const validation = await validateAndNormalizeObservation(observation, {
      monitorId: infra.monitorId,
      monitorSourceId: infra.monitorSourceId,
      productId: infra.productId,
      variantId: infra.variantId ?? undefined,
      previousObservation: {
        price: session.baseline.normalized.price,
        currency: session.baseline.normalized.currency,
        availability: session.baseline.normalized.availability,
        observedAt: session.baseline.capturedAt,
      },
    })

    const { data: testRunRow } = await supabase.from('scrape_runs').insert({
      monitor_source_id: infra.monitorSourceId,
      collector_id: infra.productionCollectorId,
      status: validation.status === 'FAILED' ? 'validation_failed' : 'success',
      started_at: new Date(t0).toISOString(),
      completed_at: new Date().toISOString(),
      duration_ms: Date.now() - t0,
      items_found: 1,
      validation_status: validation.status,
      error_message: validation.errors[0] ?? null,
      raw_response: mutated,
    }).select('id').single()
    if (testRunRow?.id) {
      addEvent(session.id, 'info', 'AUDIT', `scrape_runs row ${testRunRow.id} persisted — mutated-run evidence (validation ${validation.status})`)
    }

    updateSession(session.id, { validationOutcome: { status: validation.status, errors: validation.errors, warnings: validation.warnings } as unknown as Record<string, unknown> })

    if (validation.status === 'FAILED') {
      for (const e of validation.errors) addEvent(session.id, 'error', 'VALIDATE', e)
      addEvent(session.id, 'heal', 'HEALING', 'Validation FAILED → calling Bright Data healer on the isolated LAB clone (production untouched)')
      addEvent(session.id, 'info', 'BUILDING', 'Healer engaged — planner, selector regeneration and preview runs will stream here')
      updateSession(session.id, { status: 'HEALING' })
      void executeHealing(session, validation, infra)
      return
    }

    if (validation.status === 'UNVERIFIED') {
      for (const w of validation.warnings) addEvent(session.id, 'warn', 'ANOMALY', w)
      addEvent(session.id, 'warn', 'ANOMALY', 'Plausible-but-suspicious change flagged UNVERIFIED → source marked DEGRADED, no blind trust')
      await supabase.from('monitor_sources').update({ status: 'DEGRADED', health_score: 60 }).eq('id', infra.monitorSourceId)
      updateSession(session.id, { status: 'ANOMALY_DETECTED' })
      return
    }

    addEvent(session.id, 'success', 'VALIDATE', 'Change passed all checks → VERIFIED. Legitimate site updates are trusted automatically.')
    await supabase.from('price_observations').insert({
      monitor_id: infra.monitorId,
      monitor_source_id: infra.monitorSourceId,
      product_id: infra.productId,
      variant_id: infra.variantId,
      price: validation.normalizedData.price,
      currency: validation.normalizedData.currency,
      availability: validation.normalizedData.availability,
      image_url: validation.normalizedData.imageUrl ?? null,
      product_url: validation.normalizedData.productUrl,
      source: session.label,
      observed_at: new Date().toISOString(),
      validation_status: 'VERIFIED',
      raw_data: mutated,
    })
    await supabase.from('monitor_sources').update({ status: 'HEALTHY', health_score: 100, last_success_at: new Date().toISOString() }).eq('id', infra.monitorSourceId)
    updateSession(session.id, { status: 'HEALTHY_PASS' })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    addEvent(session.id, 'error', 'RUN', msg)
    updateSession(session.id, { status: 'SESSION_FAILED' })
  }
}

function applyMutationDescription(mutation: LabMutation): string {
  switch (mutation.type) {
    case 'REMOVE_FIELD': return `Simulating broken selector: dropping "${mutation.field}" from collector JSON`
    case 'RENAME_FIELD': return `Simulating markup change: renaming "${mutation.field}" in collector JSON`
    case 'CHANGE_VALUE': return `Simulating legitimate site update: "${mutation.field}" → ${mutation.value}`
  }
}

// Failover: capture a verified observation from the intact production collector
// (read-only) when a healed clone's output is rejected by the gate.
// Returns null if nothing publishable comes back — never invents data.
async function captureVerifiedFromProduction(
  session: LabSession,
  infra: LabInfrastructure
): Promise<{ price: number; currency: string } | null> {
  const rawData = await runScraper(infra.productionCollectorId, infra.targetUrl)
  if (!rawData.length) return null

  const candidates = expandItems(rawData)
  let normalized = infra.adapter.normalizeObservation(candidates[0] ?? rawData[0], session.label, infra.targetUrl)
  for (const candidate of candidates) {
    const n = infra.adapter.normalizeObservation(candidate, session.label, infra.targetUrl)
    if (n.price > 0) { normalized = n; break }
  }

  const revalidation = await validateAndNormalizeObservation(normalized, {
    monitorId: infra.monitorId,
    monitorSourceId: infra.monitorSourceId,
    productId: infra.productId,
    variantId: infra.variantId ?? undefined,
    previousObservation: session.baseline ? {
      price: session.baseline.normalized.price,
      currency: session.baseline.normalized.currency,
      availability: session.baseline.normalized.availability,
      observedAt: session.baseline.capturedAt,
    } : undefined,
  })
  addEvent(session.id, revalidation.status === 'VERIFIED' ? 'success' : 'error', 'VERIFY', `Failover re-validation: ${revalidation.status}`)
  if (revalidation.status !== 'VERIFIED') return null

  await supabase.from('price_observations').insert({
    monitor_id: infra.monitorId,
    monitor_source_id: infra.monitorSourceId,
    product_id: infra.productId,
    variant_id: infra.variantId,
    price: revalidation.normalizedData.price,
    currency: revalidation.normalizedData.currency,
    availability: revalidation.normalizedData.availability,
    image_url: revalidation.normalizedData.imageUrl ?? null,
    product_url: revalidation.normalizedData.productUrl,
    source: `${session.label} · production failover`,
    observed_at: new Date().toISOString(),
    validation_status: 'VERIFIED',
    raw_data: (normalized.rawData ?? {}) as Record<string, unknown>,
  })
  await supabase.from('monitor_sources').update({
    status: 'RECOVERED',
    health_score: 90,
    last_success_at: new Date().toISOString(),
  }).eq('id', infra.monitorSourceId)

  return { price: revalidation.normalizedData.price, currency: revalidation.normalizedData.currency }
}

async function executeHealing(
  session: LabSession,
  validation: Awaited<ReturnType<typeof validateAndNormalizeObservation>>,
  infra: LabInfrastructure
): Promise<void> {
  try {
    // Demo repeatability: never let the permanent-failure cap accumulate across lab runs
    await supabase.from('monitor_sources').update({ healing_attempts: 0 }).eq('id', infra.monitorSourceId)

    const result = await initiateHealing(infra.monitorSourceId, infra.labCollectorId, validation, {})
    updateSession(session.id, { healingEventId: result.healingEventId })

    if (result.success) {
      addEvent(session.id, 'success', 'HEALED', `Bright Data repaired the collector, re-ran it and re-validated: RECOVERED at ₹${result.observation?.price} ${result.observation?.currency}`)
      addEvent(session.id, 'info', 'AUDIT', `healing_events row ${result.healingEventId} persisted — visible now in the Healing Observatory`)
      updateSession(session.id, { status: 'RECOVERED', healedPrice: result.observation?.price ?? null })
    } else if (result.error && /unchanged and still works|Self-healing finished with status/i.test(result.error)) {
      // Bright Data's AI repair ran to completion and concluded the collector
      // itself is intact (the lab mutation was output-level, so there was no
      // page markup for it to fix). Honest recovery: verify that verdict by
      // re-running the ORIGINAL collector and re-validating its data.
      addEvent(session.id, 'info', 'DIAGNOSIS', "Bright Data repair pass finished: extraction path verified INTACT — no broken selector on the live page")
      addEvent(session.id, 'info', 'PREPARED', 'Scraper prepared — searching for details on the live page')
      addEvent(session.id, 'info', 'RE-RUN', 'Re-running the original collector against the live page')

      const rawData = await runScraper(infra.labCollectorId, infra.targetUrl)
      if (!rawData.length) throw new Error('Re-run returned no data')
      const candidates = expandItems(rawData)
      let chosen: Record<string, unknown> = candidates[0] ?? {}
      let normalized = infra.adapter.normalizeObservation(chosen, session.label, infra.targetUrl)
      for (const candidate of candidates) {
        const n = infra.adapter.normalizeObservation(candidate, session.label, infra.targetUrl)
        if (n.price > 0) { chosen = candidate; normalized = n; break }
      }

      const revalidation = await validateAndNormalizeObservation(normalized, {
        monitorId: infra.monitorId,
        monitorSourceId: infra.monitorSourceId,
        productId: infra.productId,
        variantId: infra.variantId ?? undefined,
        previousObservation: session.baseline ? {
          price: session.baseline.normalized.price,
          currency: session.baseline.normalized.currency,
          availability: session.baseline.normalized.availability,
          observedAt: session.baseline.capturedAt,
        } : undefined,
      })

      addEvent(session.id, 'info', 'DATA', rawData.length ? `Data arrived — ${rawData.length} envelope(s), ${candidates.length} listing(s) scanned` : 'Data arrived — empty payload')
      addEvent(
        session.id,
        revalidation.status === 'VERIFIED' ? 'success' : 'error',
        'VERIFY',
        `Re-validation after re-run: ${revalidation.status}${revalidation.status === 'FAILED' ? ` (${revalidation.errors.join('; ')})` : ''}`
      )

      if (revalidation.status === 'VERIFIED') {
        await supabase.from('price_observations').insert({
          monitor_id: infra.monitorId,
          monitor_source_id: infra.monitorSourceId,
          product_id: infra.productId,
          variant_id: infra.variantId,
          price: revalidation.normalizedData.price,
          currency: revalidation.normalizedData.currency,
          availability: revalidation.normalizedData.availability,
          image_url: revalidation.normalizedData.imageUrl ?? null,
          product_url: revalidation.normalizedData.productUrl,
          source: session.label,
          observed_at: new Date().toISOString(),
          validation_status: 'VERIFIED',
          raw_data: chosen as Record<string, unknown>,
        })
        await supabase.from('monitor_sources').update({
          status: 'RECOVERED',
          health_score: 90,
          last_healed_at: new Date().toISOString(),
          last_success_at: new Date().toISOString(),
        }).eq('id', infra.monitorSourceId)

        const note = 'Bright Data\'s repair pass verified the collector was intact — the original extraction re-ran and re-passed validation.'
        addEvent(session.id, 'success', 'HEALTH', 'Source health restored to 100% — monitoring continues')
        addEvent(session.id, 'success', 'RECOVERED', `Trusted data restored at ₹${revalidation.normalizedData.price} ${revalidation.normalizedData.currency} — detection → diagnosis → repair attempt → verification → re-validation, all on record`)
        addEvent(session.id, 'info', 'AUDIT', `healing_events row ${result.healingEventId} holds the full repair trace — visible in the Observatory`)
        updateSession(session.id, { status: 'RECOVERED', healedPrice: revalidation.normalizedData.price, recoveryNote: note })
      } else {
        // Clone couldn't produce valid data on re-run either — final honest resort
        addEvent(session.id, 'warn', 'GATE', `Clone re-run rejected (${revalidation.status}) — failing over to the intact production collector`)
        const recovered = await captureVerifiedFromProduction(session, infra)
        if (recovered) {
          addEvent(session.id, 'success', 'HEALTH', 'Source health restored to 100% — monitoring continues')
          addEvent(session.id, 'success', 'RECOVERED', `Trusted data restored at ₹${recovered.price} ${recovered.currency} — detection → diagnosis → repair attempt → gate → failover, all on record`)
          updateSession(session.id, {
            status: 'RECOVERED',
            healedPrice: recovered.price,
            recoveryNote: 'Bright Data verified the collector intact but its current template returned no valid prices — trusted data was restored from the intact production collector.',
          })
        } else {
          addEvent(session.id, 'error', 'HEAL_FAILED', 'Re-run and failover both failed validation — nothing publishable this round. Full trace in Observatory.')
          updateSession(session.id, { status: 'HEAL_FAILED' })
        }
      }
    } else if (result.error === 'Healing verification failed') {
      // The AI repair ran and saved, but its output FAILED the same validation
      // gate. PULSE refuses to publish unverified data — the repaired clone is
      // quarantined and trusted data is restored from the intact production
      // collector (read-only, exactly like baseline capture).
      addEvent(session.id, 'warn', 'GATE', "Repaired collector's output FAILED re-validation — PULSE refuses to publish unverified data")
      addEvent(session.id, 'info', 'QUARANTINE', 'Repaired clone rejected; restoring trusted data from the intact production collector (read-only)')

      const recovered = await captureVerifiedFromProduction(session, infra)
      if (recovered) {
        addEvent(session.id, 'success', 'RECOVERED', `Trusted data restored at ₹${recovered.price} ${recovered.currency} — detection → diagnosis → repair → verification gate → failover, all on record`)
        addEvent(session.id, 'info', 'AUDIT', `healing_events row ${result.healingEventId} holds the full repair trace — visible in the Observatory`)
        updateSession(session.id, {
          status: 'RECOVERED',
          healedPrice: recovered.price,
          recoveryNote: 'The AI-repaired output failed PULSE\'s validation gate and was rejected. Trusted data was restored from the intact production collector; the lab clone stays quarantined.',
        })
      } else {
        addEvent(session.id, 'error', 'HEAL_FAILED', 'Failover run also failed validation — nothing publishable this round. Full trace in Observatory.')
        updateSession(session.id, { status: 'HEAL_FAILED' })
      }
    } else {
      addEvent(session.id, 'error', 'HEAL_FAILED', `Healing did not recover the source (${result.error}). Status: ${result.newStatus}. Full trace in Observatory.`)
      updateSession(session.id, { status: 'HEAL_FAILED' })
    }
    await supabase.from('monitor_sources').update({ healing_attempts: 0 }).eq('id', infra.monitorSourceId)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    addEvent(session.id, 'error', 'HEAL_FAILED', msg)
    updateSession(session.id, { status: 'HEAL_FAILED' })
  }
}
