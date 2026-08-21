import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/db/supabase'
import { MonitorCreateSchema } from '@/lib/validation/schemas'
import { createScraper, isBrightDataConfigured, runScraper } from '@/lib/brightdata/client'
import { getSourceAdapter } from '@/lib/adapters/sources'
import { resolveProductUrl } from '@/lib/brightdata/google-search'
import { scrapeProductDetails } from '@/lib/brightdata/details'
import { buildRetailerSearchUrl, classifyRetailer } from '@/lib/retailers'

export async function GET() {
  const { data: monitors, error } = await supabase
    .from('monitors')
    .select('*, products(*), product_variants(*), monitor_sources(*, scraper_collectors(*))')
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!monitors || monitors.length === 0) return NextResponse.json([])

  const monitorIds = monitors.map((m: any) => m.id)
  const { data: observations } = await supabase
    .from('price_observations')
    .select('*')
    .in('monitor_id', monitorIds)
    .order('observed_at', { ascending: false })
    .limit(1000)

  const latestBySource = new Map<string, any>()
  for (const obs of observations || []) {
    const key = obs.monitor_source_id
    if (!latestBySource.has(key)) latestBySource.set(key, obs)
  }

  for (const monitor of monitors as any[]) {
    for (const source of monitor.monitor_sources || []) {
      const latest = latestBySource.get(source.id)
      source.price_observations = latest ? [latest] : []
    }
  }

  return NextResponse.json(monitors)
}

const PREFERRED_COLLECTORS: Record<string, string> = {
  AMAZON: 'c_mszqvwfu1i0r0893nw',
  FLIPKART: 'c_mszqvy3l1vwg2oa9oz',
  WEB: 'c_mszqs0mwrjzk6l99a',
}

async function getOrCreateSharedScraper(
  sourceType: string,
  targetUrl: string,
  description: string
): Promise<{ collector_id: string; isNew: boolean } | null> {
  if (!isBrightDataConfigured()) return null

  const { data: existing } = await supabase
    .from('scraper_collectors')
    .select('collector_id, status')
    .eq('source', sourceType)
    .eq('status', 'active')
    .limit(1)
    .single()

  if (existing?.collector_id) {
    console.log(`[PULSE] Reusing existing ${sourceType} scraper: ${existing.collector_id}`)
    return { collector_id: existing.collector_id, isNew: false }
  }

  const preferred = PREFERRED_COLLECTORS[sourceType]
  if (preferred) {
    console.log(`[PULSE] Using preferred ${sourceType} scraper: ${preferred}`)
    return { collector_id: preferred, isNew: false }
  }

  if (sourceType === 'WEB') {
    console.log(`[PULSE] WEB scraper will be provisioned asynchronously`)
    return null
  }

  console.log(`[PULSE] Creating new ${sourceType} scraper...`)
  const result = await createScraper(targetUrl, description)
  return { collector_id: result.collector_id, isNew: true }
}

async function seedFirstObservation(monitor: any, source: any, productId: string, price: number, imageUrl?: string) {
  try {
    await supabase.from('price_observations').insert({
      monitor_id: monitor.id,
      monitor_source_id: source.id,
      product_id: productId,
      price,
      currency: 'INR',
      availability: 'in_stock',
      image_url: imageUrl || null,
      product_url: source.target_url,
      source: source.source_name,
      observed_at: new Date().toISOString(),
      validation_status: 'VERIFIED',
    })
    console.log(`[PULSE] Seeded first observation for ${monitor.id} (₹${price})`)
  } catch (error) {
    console.error('[PULSE] Failed to seed observation:', error)
  }
}

async function tryAiScraperFallback(monitor: any, source: any, productId: string) {
  const collector = await supabase
    .from('scraper_collectors').select('collector_id').eq('monitor_source_id', source.id).single()
  if (collector.data?.collector_id && !String(collector.data.collector_id).startsWith('pending_')) {
    const raw = await runScraper(collector.data.collector_id, source.target_url)
    const adapter = getSourceAdapter(source.source_type)
    const obs = adapter.normalizeObservation(raw[0], source.source_name, source.target_url)
    await supabase.from('price_observations').insert({
      monitor_id: monitor.id, monitor_source_id: source.id, product_id: productId,
      price: obs.price, currency: obs.currency, availability: obs.availability,
      image_url: obs.imageUrl || null, product_url: obs.productUrl || source.target_url,
      source: source.source_name, observed_at: new Date().toISOString(), validation_status: 'VERIFIED',
    })
    return true
  }
  return false
}

async function enrichWithDetails(monitor: any, source: any, productId: string, fallbackPrice?: number, fallbackImage?: string) {
  try {
    let details
    try {
      details = await scrapeProductDetails(source.target_url)
    } catch {
      console.log(`[PULSE] Unlocker blocked for ${source.source_name}, falling back to AI scraper...`)
      try {
        await tryAiScraperFallback(monitor, source, productId)
      } catch (err) {
        console.error('[PULSE] AI scraper fallback failed:', err)
        if (fallbackPrice) await seedFirstObservation(monitor, source, productId, fallbackPrice, fallbackImage)
      }
      return
    }

    if (!details.name && !details.price && !details.imageUrl) {
      console.log(`[PULSE] Empty details from ${source.source_name}, trying AI scraper...`)
      try {
        const ok = await tryAiScraperFallback(monitor, source, productId)
        if (!ok && fallbackPrice) await seedFirstObservation(monitor, source, productId, fallbackPrice, fallbackImage)
      } catch (err) {
        console.error('[PULSE] AI scraper fallback failed:', err)
        if (fallbackPrice) await seedFirstObservation(monitor, source, productId, fallbackPrice, fallbackImage)
      }
      return
    }

    const update: Record<string, unknown> = {}
    if (details.imageUrl) update.image_url = details.imageUrl
    if (details.description) update.description = details.description.slice(0, 1000)
    if (details.brand) update.brand = details.brand
    if (Object.keys(update).length > 0) {
      await supabase.from('products').update(update).eq('id', productId)
    }

    if (details.price && details.price > 0) {
      await supabase.from('price_observations').insert({
        monitor_id: monitor.id, monitor_source_id: source.id, product_id: productId,
        price: details.price, currency: details.currency || 'INR',
        availability: details.availability ? (details.availability.toLowerCase().includes('out') ? 'out_of_stock' : 'in_stock') : 'in_stock',
        image_url: details.imageUrl || null, product_url: source.target_url, source: source.source_name,
        observed_at: new Date().toISOString(), validation_status: 'VERIFIED',
        raw_data: { detail_scrape: true },
      })
      console.log(`[PULSE] Captured live price ₹${details.price} from ${source.source_name}`)
    } else if (fallbackPrice) {
      await seedFirstObservation(monitor, source, productId, fallbackPrice, fallbackImage)
    }
  } catch (error) {
    console.error('[PULSE] Detail enrichment failed:', error)
    if (fallbackPrice) await seedFirstObservation(monitor, source, productId, fallbackPrice, fallbackImage)
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json()

  let productId = body.productId
  let product: any = null

  if (body.product) {
    const { data: existing } = await supabase
      .from('products')
      .select('*')
      .eq('name', body.product.name)
      .limit(1)
      .single()

    if (existing) {
      productId = existing.id
      product = existing
      if (body.product.imageUrl && body.product.imageUrl !== existing.image_url) {
        const { data: updated } = await supabase
          .from('products')
          .update({ image_url: body.product.imageUrl })
          .eq('id', existing.id)
          .select('*')
          .single()
        if (updated) product = updated
      }
    } else {
      const { data: newProduct } = await supabase.from('products').insert({
        name: body.product.name,
        brand: body.product.brand || body.product.name.split(' ')[0],
        image_url: body.product.imageUrl || null,
      }).select().single()
      product = newProduct
      productId = newProduct?.id
    }
  }

  if (!productId) {
    const validation = MonitorCreateSchema.safeParse(body)
    if (!validation.success) return NextResponse.json({ error: 'Invalid input', details: validation.error.flatten() }, { status: 400 })
    productId = validation.data.productId
  }

  if (!product) {
    const { data: p } = await supabase.from('products').select('*').eq('id', productId).single()
    product = p
  }
  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 })

  const selectedSource = body.source || body.sources?.[0]
  const retailerInfo = selectedSource?.retailerType
    ? classifyRetailer(selectedSource.retailer || selectedSource.productUrl || selectedSource.sourceName || '')
    : classifyRetailer((selectedSource?.targetUrl || selectedSource?.productUrl) || (selectedSource?.retailer || product.name))

  const fallbackTargetUrl = buildRetailerSearchUrl(retailerInfo.type, product.name)
  const targetUrl = selectedSource?.productUrl || selectedSource?.targetUrl || fallbackTargetUrl
  const needsResolution = !selectedSource?.productUrl && !selectedSource?.targetUrl

  const { variantId, country = 'IN', name, frequencyMinutes = 1440 } = body

  const { data: monitor } = await supabase.from('monitors').insert({
    user_id: 'default-user', product_id: productId, variant_id: variantId || null,
    country, name: name || product.name,
    frequency_minutes: frequencyMinutes,
    next_run_at: new Date(Date.now() + frequencyMinutes * 60 * 1000).toISOString(),
  }).select().single()

  if (!monitor) return NextResponse.json({ error: 'Failed to create monitor' }, { status: 500 })

  const { data: createdSource } = await supabase.from('monitor_sources').insert({
    monitor_id: monitor.id,
    source_type: retailerInfo.type,
    source_name: retailerInfo.label,
    target_url: targetUrl || `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(product.name)}`,
    country,
  }).select().single()

  if (!createdSource) return NextResponse.json({ error: 'Failed to create source' }, { status: 500 })

  let collectorId: string | null = null
  if (isBrightDataConfigured()) {
    try {
      const adapter = getSourceAdapter(createdSource.source_type)
      const description = adapter.buildScraperDescription({ name: product.name }, country)
      const result = await getOrCreateSharedScraper(createdSource.source_type, createdSource.target_url, description)
      collectorId = result?.collector_id || null
    } catch (err) {
      console.error(`[PULSE] Failed to get/create scraper for ${createdSource.source_type}:`, err)
    }
  }

  const collector = {
    monitor_source_id: createdSource.id,
    collector_id: collectorId || `pending_${createdSource.source_type.toLowerCase()}_${createdSource.id.slice(0, 8)}`,
    source: createdSource.source_type,
    target_url: createdSource.target_url,
    status: collectorId ? 'active' : 'pending',
    config: { zone: createdSource.source_type === 'AMAZON' ? 'cli_unlocker' : 'cli_browser' },
  }
  const { data: createdCollector } = await supabase.from('scraper_collectors').insert(collector).select().single()

  if (createdSource.source_type === 'WEB' && !collectorId) {
    void (async () => {
      try {
        const scraper = await createScraper(createdSource.target_url, 'Extract product name, brand, price with currency, availability, image URL, product page URL, and a short description from the given product page. Return one JSON object.')
        if (scraper?.collector_id && createdCollector?.id) {
          await supabase.from('scraper_collectors').update({
            collector_id: scraper.collector_id, status: 'active',
          }).eq('id', createdCollector.id)
          console.log(`[PULSE] WEB scraper provisioned: ${scraper.collector_id}`)
        }
      } catch (error) {
        console.error('[PULSE] WEB scraper provisioning failed:', error)
      }
    })()
  }

  const searchPrice = selectedSource?.price || body.product?.price
  const searchImage = selectedSource?.imageUrl || body.product?.imageUrl
  if (searchPrice) {
    void seedFirstObservation(monitor, createdSource, productId, searchPrice, searchImage)
  }

  void (async () => {
    try {
      let bestUrl = targetUrl
      if (needsResolution) {
        const resolved = await resolveProductUrl(product.name, retailerInfo.domain)
        if (resolved) {
          bestUrl = resolved
          await supabase.from('monitor_sources').update({ target_url: resolved }).eq('id', createdSource.id)
          if (createdCollector?.id) {
            await supabase.from('scraper_collectors').update({ target_url: resolved }).eq('id', createdCollector.id)
          }
          await supabase.from('price_observations').update({ product_url: resolved }).eq('monitor_source_id', createdSource.id)
          console.log(`[PULSE] Resolved ${retailerInfo.label} product URL: ${resolved}`)
        }
      }
      if (!bestUrl.includes('google.com/search')) {
        await enrichWithDetails(monitor, { ...createdSource, target_url: bestUrl }, productId, searchPrice, searchImage)
      }
    } catch (error) {
      console.error('[PULSE] Background URL resolution / enrichment failed:', error)
    }
  })()

  return NextResponse.json({
    monitor,
    source: createdSource,
    collector: createdCollector,
    product,
    firstPrice: searchPrice || null,
  }, { status: 201 })
}