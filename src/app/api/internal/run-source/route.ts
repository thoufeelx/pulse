import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/db/supabase'
import { runMonitorSource } from '@/lib/monitoring/engine'

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  const expected = `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`

  if (authHeader !== expected) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const { sourceId } = body

  if (!sourceId) {
    return NextResponse.json({ error: 'sourceId required' }, { status: 400 })
  }

  try {
    const result = await runMonitorSource(sourceId)
    return NextResponse.json(result)
  } catch (error) {
    console.error('[INTERNAL RUN] Error:', error)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}