import { NextResponse } from 'next/server'
import { listRecentSessions } from '@/lib/lab/persisted-store'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const sessions = await listRecentSessions(10)
    return NextResponse.json(sessions)
  } catch {
    return NextResponse.json([])
  }
}
