import { supabase } from '@/lib/db/supabase'
import { getSourceAdapter, flattenOutput } from '@/lib/adapters/sources'
import { validateAndNormalizeObservation, getPreviousObservation } from '@/lib/validation/engine'
import { checkAndHealIfNeeded, reconcileStaleHealing } from '@/lib/healing/engine'
import { checkAndTriggerAlerts } from '@/lib/notifications/alerts'
import { runScraper } from '@/lib/brightdata/client'
import { scrapeProductDetails } from '@/lib/brightdata/details'
import { searchOfferPrice } from '@/lib/brightdata/google-search'
import type { MonitorRunResult, PriceObservation } from '@/types'

export async function runMonitorSource(monitorSourceId: string): Promise<MonitorRunResult> {
  const startTime = Date.now()
  console.log(`[PULSE] Monitor started`)

  // Release any heal that was interrupted mid-flight before deciding on state
  await reconcileStaleHealing()

  const { data: monitorSource } = await supabase
    .from('monitor_sources')
    .select('*, monitors(*, products(*), product_variants(*)), scraper_collectors(*)')
    .eq('id', monitorSourceId)
    .single()

  if (!monitorSource) throw new Error(`Monitor source not found: ${monitorSourceId}`)
  // "Last Checked" means we ATTEMPTED a check — stamp it before any work so
  // the UI reflects the attempt even if the crawl later dies or times out.
  await supabase.from('monitor_sources').update({ last_run_at: new Date().toISOString() }).eq('id', monitorSourceId)
  if (!monitorSource.monitors.is_active) return { success: false, observations: [], errors: ['Monitor is inactive'], healingTriggered: false }

  // PostgREST returns the embedded relation as an object when the FK is
  // one-to-one (unique constraint) and an array otherwise — accept both.
  const embeddedCollectors = monitorSource.scraper_collectors
  const collector = Array.isArray(embeddedCollectors) ? embeddedCollectors[0] : embeddedCollectors
  if (!collector || Array.isArray(collector)) {
    return { success: false, observations: [], errors: ['No scraper configured. Please create a new monitor.'], healingTriggered: false }
  }
  if (String(collector.collector_id).startsWith('pending_') && (monitorSource.source_type === 'AMAZON' || monitorSource.source_type === 'FLIPKART')) {
    return { success: false, observations: [], errors: ['Collector is still being provisioned, will retry on next check'], healingTriggered: false }
  }

  console.log(`[PULSE] Source: ${monitorSource.source_name}`)
  console.log(`[PULSE] Collector: ${collector.collector_id}`)
  console.log(`[PULSE] Scrape started`)

  const { data: scrapeRun } = await supabase.from('scrape_runs').insert({
    monitor_source_id: monitorSourceId, collector_id: collector.collector_id,
    status: 'running', started_at: new Date().toISOString(),
  }).select().single()

  try {
    const monitor = monitorSource.monitors
    const adapter = getSourceAdapter(monitorSource.source_type)
    const targetUrl = monitorSource.target_url || adapter.buildTargetUrl({
      name: monitor.products.name,
      variant: monitor.product_variants?.storage,
      color: monitor.product_variants?.color,
      sku: monitor.product_variants?.sku,
    }, monitorSource.country)

    let rawData: unknown[]
    if (monitorSource.source_type === 'AMAZON' || monitorSource.source_type === 'FLIPKART') {
      rawData = await runScraper(collector.collector_id, targetUrl)
    } else {
      const details = await scrapeProductDetails(targetUrl)
      rawData = [{
        product_name: details.name,
        brand: details.brand,
        price: { value: details.price || 0, currency: details.currency || 'INR' },
        availability: details.availability || 'In stock',
        image_url: details.imageUrl,
        product_url: targetUrl,
        description: details.description,
      }]
    }

    console.log(`[PULSE] Extraction completed`)

    if (!rawData.length) throw new Error('No observations returned from scraper')

    const flattened = flattenOutput(rawData[0]) || rawData[0]
    const observation = adapter.normalizeObservation(flattened, monitorSource.source_type, targetUrl)
    const prevObs = await getPreviousObservation(monitorSourceId)

    if ((monitorSource.source_type === 'AMAZON' || monitorSource.source_type === 'FLIPKART') && (!observation.price || observation.price <= 0)) {
      console.log(`[PULSE] AI scraper returned no price, falling back to Google offers grid...`)
      const domain = new URL(targetUrl).hostname.replace(/^(www\.|m\.)/, '')
      const googlePrice = await searchOfferPrice(monitor.products.name, domain)
      if (googlePrice > 0) {
        observation.price = googlePrice
        observation.currency = 'INR'
        observation.rawData = { ...(observation.rawData || {}), google_fallback_price: googlePrice } as Record<string, unknown>
        console.log(`[PULSE] Google fallback price: ${formatPrice(googlePrice, 'INR')}`)
      }
    }

    const validationResult = await validateAndNormalizeObservation(observation, {
      monitorId: monitor.id, monitorSourceId, productId: monitor.product_id, variantId: monitor.variant_id,
      previousObservation: prevObs ? { price: Number(prevObs.price), currency: prevObs.currency, availability: prevObs.availability, observedAt: prevObs.observed_at } : undefined,
    })

    if (validationResult.status === 'FAILED') {
      console.log(`[PULSE] Validation failed`)
      validationResult.errors.forEach(e => console.log(`[PULSE] ${e}`))

      await supabase.from('scrape_runs').update({
        status: 'failed', completed_at: new Date().toISOString(), duration_ms: Date.now() - startTime,
        validation_status: 'FAILED', error_message: validationResult.errors.join('; '), raw_response: rawData[0] as Record<string, unknown>,
      }).eq('id', scrapeRun.id)

      const healingResult = await checkAndHealIfNeeded(monitorSourceId, collector.collector_id, validationResult)
      await supabase.from('monitor_sources').update({ last_failure_at: new Date().toISOString(), last_run_at: new Date().toISOString() }).eq('id', monitorSourceId)
      return { success: false, observations: [], errors: validationResult.errors, healingTriggered: healingResult.healed, healingEventId: healingResult.result?.healingEventId }
    }

    console.log(`[PULSE] Validation passed`)

    const { data: savedObs } = await supabase.from('price_observations').insert({
      monitor_id: monitor.id, monitor_source_id: monitorSourceId, product_id: monitor.product_id,
      variant_id: monitor.variant_id, price: validationResult.normalizedData.price, currency: validationResult.normalizedData.currency,
      availability: validationResult.normalizedData.availability, image_url: validationResult.normalizedData.imageUrl,
      product_url: validationResult.normalizedData.productUrl, source: validationResult.normalizedData.source,
      observed_at: new Date().toISOString(), validation_status: validationResult.status,
      raw_data: validationResult.normalizedData.rawData, validation_errors: validationResult.normalizedData.validationErrors,
    }).select().single()

    await checkAndTriggerAlerts(savedObs)

    await supabase.from('scrape_runs').update({
      status: 'completed', completed_at: new Date().toISOString(), duration_ms: Date.now() - startTime,
      items_found: rawData.length, validation_status: validationResult.status, raw_response: rawData[0] as Record<string, unknown>,
    }).eq('id', scrapeRun.id)

    // Status restore: verified/unverified runs must lift sources out of
    // stale HEALING/FAILED/DEGRADED states (see checkAndHealIfNeeded).
    await checkAndHealIfNeeded(monitorSourceId, collector.collector_id, validationResult)

    await supabase.from('monitor_sources').update({
      last_success_at: new Date().toISOString(), last_run_at: new Date().toISOString(),
    }).eq('id', monitorSourceId)

    const { data: mon } = await supabase.from('monitors').select('frequency_minutes').eq('id', monitor.id).single()
    if (mon) {
      await supabase.from('monitors').update({
        last_run_at: new Date().toISOString(),
        next_run_at: new Date(Date.now() + mon.frequency_minutes * 60 * 1000).toISOString(),
      }).eq('id', monitor.id)
    }

    console.log(`[PULSE] Current price: ${formatPrice(validationResult.normalizedData.price, validationResult.normalizedData.currency)}`)
    console.log(`[PULSE] Monitor continuing`)

    return { success: true, observations: [savedObs as PriceObservation], errors: [], healingTriggered: false }
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error'
    console.log(`[PULSE] Scrape failed: ${msg}`)

    await supabase.from('scrape_runs').update({
      status: 'error', completed_at: new Date().toISOString(), duration_ms: Date.now() - startTime, error_message: msg,
    }).eq('id', scrapeRun.id)

    await supabase.from('monitor_sources').update({ last_failure_at: new Date().toISOString(), last_run_at: new Date().toISOString() }).eq('id', monitorSourceId)
    return { success: false, observations: [], errors: [msg], healingTriggered: false }
  }
}

export async function runAllActiveMonitors(): Promise<void> {
  const { data: monitors } = await supabase
    .from('monitors')
    .select('*, sources:monitor_sources!inner(*, scraper_collectors(*))')
    .eq('is_active', true)
    .or('next_run_at.is.null,next_run_at.lte.' + new Date().toISOString())

  if (!monitors) return

  for (const monitor of monitors) {
    const sources = (monitor as { sources?: { id: string; scraper_collectors?: { collector_id: string }[] }[] }).sources || []
    for (const source of sources) {
      if ((source.scraper_collectors?.length ?? 0) > 0) {
        try { await runMonitorSource(source.id) }
        catch (error) { console.error(`[PULSE] Error running source ${source.id}:`, error) }
      }
    }
  }
}

function formatPrice(price: number, currency: string): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(price)
}
