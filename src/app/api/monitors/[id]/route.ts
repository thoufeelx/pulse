import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/db/supabase'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const { data: monitor, error } = await supabase
    .from('monitors')
    .select('*, products(*), product_variants(*), monitor_sources(*, scraper_collectors(*), healing_events(*), price_observations(*))')
    .eq('id', id)
    .single()

  if (error || !monitor) return NextResponse.json({ error: 'Monitor not found' }, { status: 404 })

  const { data: alerts } = await supabase.from('alerts').select('*').eq('monitor_id', id)
  const { data: observations } = await supabase.from('price_observations').select('*').eq('monitor_id', id).order('observed_at', { ascending: false }).limit(100)

  return NextResponse.json({ ...(monitor || {}), alerts: alerts || [], observations: observations || [] })
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await request.json()

  const { data, error } = await supabase.from('monitors').update({
    ...(body.isActive !== undefined && { is_active: body.isActive }),
    ...(body.frequencyMinutes && { frequency_minutes: body.frequencyMinutes }),
    ...(body.name && { name: body.name }),
  }).eq('id', id).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { error } = await supabase.from('monitors').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}