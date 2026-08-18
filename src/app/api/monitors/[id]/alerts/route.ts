import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/db/supabase'
import { AlertSchema } from '@/lib/validation/schemas'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { data: alerts } = await supabase.from('alerts').select('*, notification_events(*)').eq('monitor_id', id).order('created_at', { ascending: false })
  return NextResponse.json(alerts || [])
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await request.json()
  const validation = AlertSchema.safeParse({ ...body, monitorId: id })
  if (!validation.success) return NextResponse.json({ error: 'Invalid input', details: validation.error.flatten() }, { status: 400 })

  const { data: alert, error } = await supabase.from('alerts').insert({
    user_id: 'default-user', monitor_id: id, email: validation.data.email,
    target_price: validation.data.targetPrice, currency: validation.data.currency,
  }).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(alert, { status: 201 })
}