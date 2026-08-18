import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/db/supabase'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { searchParams } = new URL(request.url)
  const range = searchParams.get('range') || '30d'
  const sourceId = searchParams.get('sourceId')

  const daysMap: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, 'all': 3650 }
  const since = new Date(Date.now() - (daysMap[range] || 30) * 24 * 60 * 60 * 1000)

  let query = supabase.from('price_observations')
    .select('id, price, currency, availability, source, observed_at, validation_status, monitor_source_id')
    .eq('monitor_id', id)
    .gte('observed_at', since.toISOString())
    .eq('validation_status', 'VERIFIED')
    .order('observed_at', { ascending: true })

  if (sourceId) query = query.eq('monitor_source_id', sourceId)

  const { data: observations } = await query
  if (!observations?.length) {
    return NextResponse.json({ prices: [], calendar: [], summary: { currentPrice: null, lowestPrice: null, highestPrice: null, currency: 'INR', change: null, observationCount: 0 } })
  }

  const dailyData = new Map<string, { price: number; currency: string; source: string }[]>()
  for (const obs of observations) {
    const dateKey = obs.observed_at.split('T')[0]
    if (!dailyData.has(dateKey)) dailyData.set(dateKey, [])
    dailyData.get(dateKey)!.push({ price: Number(obs.price), currency: obs.currency, source: obs.source })
  }

  const calendar = Array.from(dailyData.entries()).map(([date, obs]) => ({
    date, price: Math.min(...obs.map(o => o.price)), currency: obs[0].currency,
    sources: Array.from(new Set(obs.map(o => o.source))), count: obs.length,
  })).sort((a, b) => a.date.localeCompare(b.date))

  const prices = observations.map(obs => ({
    date: obs.observed_at, price: Number(obs.price), currency: obs.currency,
    availability: obs.availability, source: obs.source,
  }))

  const sorted = [...observations].sort((a, b) => new Date(a.observed_at).getTime() - new Date(b.observed_at).getTime())
  const currentPrice = Number(sorted[sorted.length - 1].price)
  const lowestPrice = Math.min(...sorted.map(o => Number(o.price)))
  const highestPrice = Math.max(...sorted.map(o => Number(o.price)))

  return NextResponse.json({
    prices, calendar,
    summary: { currentPrice, lowestPrice, highestPrice, currency: observations[0].currency, change: currentPrice - lowestPrice, observationCount: observations.length },
  })
}