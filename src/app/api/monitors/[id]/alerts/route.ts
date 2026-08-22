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

  const ALERT_TYPES = ['PRICE_DROP', 'PRICE_INCREASE', 'BACK_IN_STOCK', 'OUT_OF_STOCK'] as const
  type AlertType = (typeof ALERT_TYPES)[number]
  const requestedType = typeof body?.type === 'string' ? body.type.toUpperCase() : 'PRICE_DROP'
  if (!ALERT_TYPES.includes(requestedType as AlertType)) {
    return NextResponse.json({ error: `Invalid alert type. Allowed: ${ALERT_TYPES.join(', ')}` }, { status: 400 })
  }
  const webhookUrl = typeof body?.webhook_url === 'string' && body.webhook_url.trim() ? body.webhook_url.trim() : null
  if (webhookUrl) {
    try { new URL(webhookUrl) } catch {
      return NextResponse.json({ error: 'Invalid webhook_url' }, { status: 400 })
    }
  }

  const { data: alert, error } = await supabase.from('alerts').insert({
    user_id: 'default-user', monitor_id: id, email: validation.data.email,
    target_price: validation.data.targetPrice, currency: validation.data.currency,
    type: requestedType, webhook_url: webhookUrl,
  }).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(alert, { status: 201 })
}