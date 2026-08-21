import { NextRequest, NextResponse } from 'next/server'
import { createSession, getSession } from '@/lib/lab/store'
import { captureBaseline } from '@/lib/lab/pipeline'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const sourceType = body?.sourceType
    if (!['AMAZON', 'FLIPKART', 'WEB'].includes(sourceType)) {
      return NextResponse.json({ error: 'sourceType must be AMAZON | FLIPKART | WEB' }, { status: 400 })
    }
    const session = createSession(sourceType)
    void captureBaseline(session)
    return NextResponse.json(session)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to start lab session'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  const session = getSession(id)
  if (!session) return NextResponse.json({ error: 'Session not found or expired' }, { status: 404 })
  return NextResponse.json(session)
}
