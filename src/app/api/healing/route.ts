import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/db/supabase'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const limit = Math.min(Number(req.nextUrl.searchParams.get('limit') ?? 50), 200)

  const [{ data: events, error }, { data: sources }] = await Promise.all([
    supabase
      .from('healing_events')
      .select('*, monitor_sources(id, source_name, source_type, status, health_score, config)')
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase
      .from('monitor_sources')
      .select('id, source_name, source_type, status, health_score, healing_attempts, last_healed_at, last_success_at, last_failure_at, config, monitors(name)')
      .order('updated_at', { ascending: false })
      .limit(100),
  ])

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({
    events: events ?? [],
    sources: sources ?? [],
    stats: {
      totalHeals: (events ?? []).length,
      recovered: (events ?? []).filter((e: Record<string, unknown>) => e.verification_result === 'VERIFIED').length,
      failed: (events ?? []).filter((e: Record<string, unknown>) => e.status === 'failed' || e.verification_result === 'FAILED').length,
    },
  })
}
