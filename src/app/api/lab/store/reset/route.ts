import { NextRequest, NextResponse } from 'next/server'
import { resetStoreSession } from '@/lib/lab/store-pipeline'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const sessionId = body?.sessionId
    if (typeof sessionId !== 'string' || !sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 })
    }
    const session = await resetStoreSession(sessionId)
    return NextResponse.json(session)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Reset failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
