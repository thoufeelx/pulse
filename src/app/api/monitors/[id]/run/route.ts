import { NextRequest, NextResponse } from 'next/server'
import { runMonitorSource } from '@/lib/monitoring/engine'

export async function POST(request: NextRequest, { params: _params }: { params: Promise<{ id: string }> }) {
  const body = await request.json().catch(() => ({}))
  if (!body.sourceId) return NextResponse.json({ error: 'sourceId is required' }, { status: 400 })

  try {
    const result = await runMonitorSource(body.sourceId)
    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error running monitor'
    return NextResponse.json({ success: false, observations: [], errors: [message], healingTriggered: false }, { status: 200 })
  }
}