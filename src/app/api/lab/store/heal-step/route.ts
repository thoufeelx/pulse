import { NextRequest, NextResponse } from 'next/server'
import { advanceStoreHealing } from '@/lib/lab/store-pipeline'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * One step of client-stepped healing. While a session is HEALING the browser
 * polls this route; each call performs at most one cheap action against
 * Bright Data (progress poll, gate approval) or the final verification crawl —
 * always inside the serverless time budget. The repair job itself lives in
 * Bright Data between calls.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const id = body?.sessionId
    if (typeof id !== 'string' || !id.trim()) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 })
    }
    const session = await advanceStoreHealing(id.trim())
    if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    return NextResponse.json(session)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Heal step failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
