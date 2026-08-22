import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/db/supabase'
import { reconcileStaleHealing } from '@/lib/healing/engine'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  // Serve honest state: events whose process died mid-heal are marked interrupted
  await reconcileStaleHealing()

  const limit = Math.min(Number(req.nextUrl.searchParams.get('limit') ?? 50), 200)

  const [{ data: events, error }, { data: sources }, { count: verifiedCount }, { count: unverifiedPublished }] = await Promise.all([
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
    // The integrity ledger: how many numbers PULSE has ever published, and
    // how many of them were unverified (zero by construction — the pipeline
    // physically cannot write an observation without passing the gate).
    supabase.from('price_observations').select('id', { count: 'exact', head: true }).eq('validation_status', 'VERIFIED'),
    supabase.from('price_observations').select('id', { count: 'exact', head: true }).neq('validation_status', 'VERIFIED'),
  ])

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({
    events: events ?? [],
    sources: sources ?? [],
    stats: {
      totalHeals: (events ?? []).length,
      recovered: (events ?? []).filter((e: Record<string, unknown>) => e.verification_result === 'VERIFIED').length,
      failed: (events ?? []).filter((e: Record<string, unknown>) =>
        e.status === 'failed' || e.status === 'verification_failed' || e.status === 'interrupted' || e.verification_result === 'FAILED'
      ).length,
      verifiedObservations: verifiedCount ?? 0,
      unverifiedPublished: unverifiedPublished ?? 0,
    },
  })
}
