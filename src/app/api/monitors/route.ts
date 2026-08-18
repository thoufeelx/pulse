import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/db/supabase'
import { MonitorCreateSchema } from '@/lib/validation/schemas'
import { createScraper, isBrightDataConfigured } from '@/lib/brightdata/client'
import { getSourceAdapter } from '@/lib/adapters/sources'

export async function GET() {
  const { data: monitors, error } = await supabase
    .from('monitors')
    .select('*, products(*), product_variants(*), monitor_sources(*, scraper_collectors(*))')
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(monitors)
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

  console.log(`[PULSE] Creating new ${sourceType} scraper...`)
  const result = await createScraper(targetUrl, description)
  return { collector_id: result.collector_id, isNew: true }
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const validation = MonitorCreateSchema.safeParse(body)
  if (!validation.success) return NextResponse.json({ error: 'Invalid input', details: validation.error.flatten() }, { status: 400 })

  const { productId, variantId, country, name, frequencyMinutes, sources } = validation.data

  const { data: product } = await supabase.from('products').select('*').eq('id', productId).single()
  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 })

  const { data: monitor } = await supabase.from('monitors').insert({
    user_id: 'default-user', product_id: productId, variant_id: variantId,
    country, name: name || `${product.name}${variantId ? ' - selected variant' : ''}`,
    frequency_minutes: frequencyMinutes,
  }).select().single()

  if (!monitor) return NextResponse.json({ error: 'Failed to create monitor' }, { status: 500 })

  const sourceInserts = sources.map(s => ({
    monitor_id: monitor.id, source_type: s.sourceType, source_name: s.sourceName,
    target_url: s.targetUrl, country: s.country,
  }))

  const { data: createdSources } = await supabase.from('monitor_sources').insert(sourceInserts).select()

  if (createdSources) {
    const collectorInserts = []
    for (const source of createdSources) {
      const adapter = getSourceAdapter(source.source_type)
      const productObj = {
        name: product.name,
        variant: variantId ? (product as any).storage : undefined,
        color: variantId ? (product as any).color : undefined,
        sku: variantId ? (product as any).sku : undefined,
      }
      const description = adapter.buildScraperDescription(productObj, country)

      let collectorId: string | null = null
      if (isBrightDataConfigured()) {
        try {
          const result = await getOrCreateSharedScraper(source.source_name, source.target_url, description)
          collectorId = result?.collector_id || null
        } catch (err) {
          console.error(`[PULSE] Failed to get/create scraper for ${source.source_type}:`, err)
        }
      }

      collectorInserts.push({
        monitor_source_id: source.id,
        collector_id: collectorId || `pending_${source.source_type.toLowerCase()}_${source.id.slice(0, 8)}`,
        source: source.source_name,
        target_url: source.target_url,
        status: collectorId ? 'active' : 'pending',
        config: { zone: source.source_type === 'AMAZON' ? 'cli_unlocker' : 'cli_browser' },
      })
    }
    await supabase.from('scraper_collectors').insert(collectorInserts)
  }

  return NextResponse.json({ ...monitor, sources: createdSources }, { status: 201 })
}