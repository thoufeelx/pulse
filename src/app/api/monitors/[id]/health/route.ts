import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/db/supabase'

interface HealthSourceRow {
  id: string
  source_name: string
  source_type: string
  status: string
  health_score: number
  last_run_at: string | null
  last_success_at: string | null
  last_failure_at: string | null
  last_healed_at: string | null
  healing_attempts: number
  scraper_collectors?: { collector_id: string }[]
  price_observations?: { price: number; currency: string; availability: string; observed_at: string; validation_status: string }[]
  healing_events?: { status: string; trigger_reason: string; created_at: string; verification_result: string | null }[]
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const { data: sources } = await supabase
    .from('monitor_sources')
    .select('*, scraper_collectors(*), price_observations(*, order:observed_at.desc, limit:1), healing_events(*, order:created_at.desc, limit:1)')
    .eq('monitor_id', id)

  if (!sources) return NextResponse.json({ monitorId: id, sources: [] })

  const health = (sources as unknown as HealthSourceRow[]).map((s) => ({
    id: s.id, sourceName: s.source_name, sourceType: s.source_type,
    status: s.status, healthScore: s.health_score,
    lastRunAt: s.last_run_at, lastSuccessAt: s.last_success_at,
    lastFailureAt: s.last_failure_at, lastHealedAt: s.last_healed_at,
    healingAttempts: s.healing_attempts,
    collectorId: s.scraper_collectors?.[0]?.collector_id,
    lastObservation: s.price_observations?.[0] ? {
      price: Number(s.price_observations[0].price), currency: s.price_observations[0].currency,
      availability: s.price_observations[0].availability, observedAt: s.price_observations[0].observed_at,
      validationStatus: s.price_observations[0].validation_status,
    } : null,
    lastHealingEvent: s.healing_events?.[0] ? {
      status: s.healing_events[0].status, triggerReason: s.healing_events[0].trigger_reason,
      createdAt: s.healing_events[0].created_at, verificationResult: s.healing_events[0].verification_result,
    } : null,
  }))

  return NextResponse.json({ monitorId: id, sources: health })
}