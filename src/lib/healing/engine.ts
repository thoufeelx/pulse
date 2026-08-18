import { supabase } from '@/lib/db/supabase'
import { healScraper, approveScraper, runScraper } from '@/lib/brightdata/client'
import { getSourceAdapter } from '@/lib/adapters/sources'
import { validateAndNormalizeObservation, generateHealingDescription, getPreviousObservation } from '@/lib/validation/engine'
import type { MonitorSourceStatus, ValidationStatus, ProductObservation } from '@/types'

const HEALING_STATES: MonitorSourceStatus[] = ['HEALTHY','DEGRADED','HEALING','VERIFYING','RECOVERED','FAILED','FAILED_PERMANENTLY']

interface HealingResult {
  success: boolean
  healingEventId: string
  newStatus: MonitorSourceStatus
  observation?: { price: number; currency: string; availability: string }
  error?: string
}

export async function initiateHealing(
  monitorSourceId: string,
  collectorId: string,
  validationResult: Awaited<ReturnType<typeof validateAndNormalizeObservation>>,
  rawResponse: unknown
): Promise<HealingResult> {
  const { data: monitorSource } = await supabase
    .from('monitor_sources')
    .select('*, monitors(*, products(*), product_variants(*))')
    .eq('id', monitorSourceId)
    .single()

  if (!monitorSource) throw new Error(`Monitor source not found: ${monitorSourceId}`)

  const failureReason = generateHealingDescription(validationResult)
  console.log(`[PULSE] Source integrity degraded`)
  console.log(`[PULSE] Initiating Bright Data self-healing`)

  const { data: healingEvent } = await supabase.from('healing_events').insert({
    monitor_source_id: monitorSourceId,
    collector_id: collectorId,
    trigger_reason: failureReason,
    failure_details: { errors: validationResult.errors, warnings: validationResult.warnings },
    healing_request: failureReason,
    status: 'initiated',
  }).select().single()

  await updateSourceStatus(monitorSourceId, 'HEALING')

  try {
    const healResult = await healScraper(collectorId, failureReason)
    console.log(`[PULSE] Repair generated`)

    await supabase.from('healing_events').update({
      healing_response: healResult,
      status: 'repair_generated',
    }).eq('id', healingEvent.id)

    await approveScraper(collectorId)
    console.log(`[PULSE] Repair approved`)
    console.log(`[PULSE] Re-running collector`)

    await updateSourceStatus(monitorSourceId, 'VERIFYING')

    const monitor = monitorSource.monitors
    const adapter = getSourceAdapter(monitorSource.source_type)
    const product = {
      name: monitor.products.name,
      variant: monitor.product_variants?.storage,
      color: monitor.product_variants?.color,
      sku: monitor.product_variants?.sku,
    }
    const targetUrl = adapter.buildTargetUrl(product, monitorSource.country)
    const rawData = await runScraper(collectorId, targetUrl)

    if (!rawData.length) throw new Error('No observations returned after healing')

    const observation = adapter.normalizeObservation(rawData[0], monitorSource.source_type, targetUrl)
    const prevObs = await getPreviousObservation(monitorSourceId)

    const revalidation = await validateAndNormalizeObservation(observation, {
      monitorId: monitor.id,
      monitorSourceId,
      productId: monitor.product_id,
      variantId: monitor.variant_id,
      previousObservation: prevObs ? {
        price: Number(prevObs.price), currency: prevObs.currency,
        availability: prevObs.availability, observedAt: prevObs.observed_at,
      } : undefined,
    })

    console.log(`[PULSE] Extraction completed`)

    if (revalidation.status === 'VERIFIED') {
      console.log(`[PULSE] Validation passed`)
      console.log(`[PULSE] SOURCE RECOVERED`)

      await supabase.from('healing_events').update({
        verification_result: 'VERIFIED', status: 'completed', completed_at: new Date().toISOString(),
      }).eq('id', healingEvent.id)

      await updateSourceStatus(monitorSourceId, 'RECOVERED', { last_healed_at: new Date().toISOString(), last_success_at: new Date().toISOString() })

      await supabase.from('price_observations').insert({
        monitor_id: revalidation.normalizedData.monitorId,
        monitor_source_id: monitorSourceId,
        product_id: revalidation.normalizedData.productId,
        variant_id: revalidation.normalizedData.variantId,
        price: revalidation.normalizedData.price,
        currency: revalidation.normalizedData.currency,
        availability: revalidation.normalizedData.availability,
        image_url: revalidation.normalizedData.imageUrl,
        product_url: revalidation.normalizedData.productUrl,
        source: revalidation.normalizedData.source,
        observed_at: new Date().toISOString(),
        validation_status: 'VERIFIED',
        raw_data: revalidation.normalizedData.rawData,
      })

      return {
        success: true, healingEventId: healingEvent.id, newStatus: 'RECOVERED',
        observation: { price: revalidation.normalizedData.price, currency: revalidation.normalizedData.currency, availability: revalidation.normalizedData.availability },
      }
    }

    await supabase.from('healing_events').update({
      verification_result: revalidation.status, status: 'verification_failed', completed_at: new Date().toISOString(),
    }).eq('id', healingEvent.id)

    const newStatus: MonitorSourceStatus = monitorSource.healing_attempts >= 3 ? 'FAILED_PERMANENTLY' : 'FAILED'
    await updateSourceStatus(monitorSourceId, newStatus)
    return { success: false, healingEventId: healingEvent.id, newStatus, error: 'Healing verification failed' }
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown healing error'
    console.log(`[PULSE] Healing failed: ${msg}`)

    await supabase.from('healing_events').update({
      healing_response: { error: msg }, status: 'failed', completed_at: new Date().toISOString(),
    }).eq('id', healingEvent.id)

    const newStatus: MonitorSourceStatus = monitorSource.healing_attempts >= 3 ? 'FAILED_PERMANENTLY' : 'FAILED'
    await updateSourceStatus(monitorSourceId, newStatus)
    return { success: false, healingEventId: healingEvent.id, newStatus, error: msg }
  }
}

async function updateSourceStatus(id: string, status: MonitorSourceStatus, extra: Record<string, unknown> = {}) {
  const healthScores: Record<MonitorSourceStatus, number> = {
    HEALTHY: 100, DEGRADED: 60, HEALING: 40, VERIFYING: 50,
    RECOVERED: 90, FAILED: 20, FAILED_PERMANENTLY: 0,
  }
  await supabase.from('monitor_sources').update({ status, health_score: healthScores[status], ...extra }).eq('id', id)
}

export async function checkAndHealIfNeeded(
  monitorSourceId: string, collectorId: string, validationResult: Awaited<ReturnType<typeof validateAndNormalizeObservation>>
): Promise<{ healed: boolean; result?: HealingResult }> {
  const { data: source } = await supabase.from('monitor_sources').select('status, healing_attempts').eq('id', monitorSourceId).single()
  if (!source) return { healed: false }

  if (validationResult.status === 'FAILED' && source.status !== 'HEALING' && source.status !== 'VERIFYING') {
    console.log(`[PULSE] Validation failed, initiating healing`)
    const result = await initiateHealing(monitorSourceId, collectorId, validationResult, {})
    return { healed: true, result }
  }
  if (validationResult.status === 'UNVERIFIED' && source.status === 'HEALTHY') await updateSourceStatus(monitorSourceId, 'DEGRADED')
  if (validationResult.status === 'VERIFIED' && !['HEALTHY', 'RECOVERED'].includes(source.status)) {
    await updateSourceStatus(monitorSourceId, 'HEALTHY', { last_success_at: new Date().toISOString(), healing_attempts: 0 })
  }
  return { healed: false }
}
