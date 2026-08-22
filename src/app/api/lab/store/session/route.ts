import { NextRequest, NextResponse } from 'next/server'
import { startStoreSession } from '@/lib/lab/store-pipeline'
import { loadSession } from '@/lib/lab/persisted-store'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const slug = body?.slug
    if (typeof slug !== 'string' || !slug.trim()) {
      return NextResponse.json({ error: 'slug is required' }, { status: 400 })
    }
    const session = await startStoreSession(slug.trim())
    return NextResponse.json(session)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to start store session'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  const session = await loadSession(id)
  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })
  return NextResponse.json(session)
}
