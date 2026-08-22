import { supabase } from '@/lib/db/supabase'
import type { LabEvent, LabSession } from './store'

/**
 * Persistent lab sessions.
 *
 * The original in-memory lab store resets on every server restart, which made
 * runs unreviewable after a refresh. These helpers persist full session state
 * as JSON in Postgres with an append-only event log, so history survives both
 * refreshes and deploys. The in-memory shape (LabSession) is reused unchanged
 * so the pipeline code stays identical between retailer and store modes.
 */

export type SessionRow = {
  id: string
  kind: 'STORE' | 'RETAILER'
  slug: string | null
  status: string
  payload: LabSession
}

export function newId(): string {
  return `lab_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

export async function insertSession(row: SessionRow): Promise<void> {
  const { error } = await supabase.from('lab_sessions').insert({
    id: row.id,
    kind: row.kind,
    slug: row.slug,
    status: row.status,
    payload: row.payload,
  })
  if (error) throw error
}

export async function saveSession(session: LabSession): Promise<LabSession> {
  const { error } = await supabase
    .from('lab_sessions')
    .update({ status: session.status, payload: session })
    .eq('id', session.id)
  if (error) throw error
  return session
}

/** Load one session with its full event log; null when unknown. */
export async function loadSession(id: string): Promise<(LabSession & { events: LabEvent[] }) | null> {
  const { data: row, error } = await supabase
    .from('lab_sessions')
    .select('payload')
    .eq('id', id)
    .maybeSingle()
  if (error || !row) return null

  const { data: evs } = await supabase
    .from('lab_events')
    .select('ts, level, phase, message')
    .eq('session_id', id)
    .order('id')

  return { ...(row.payload as LabSession), events: (evs ?? []) as LabEvent[] }
}

export async function appendEvent(id: string, event: Omit<LabEvent, 'ts'>): Promise<void> {
  const { error } = await supabase
    .from('lab_events')
    .insert({ session_id: id, level: event.level, phase: event.phase, message: event.message })
  if (error) throw error
}

export interface SessionSummary {
  id: string
  kind: string
  slug: string | null
  label: string
  status: string
  createdAt: string
  price: number | null
  healedPrice: number | null
}

/** Recent runs across both modes for the lab's history strip. */
export async function listRecentSessions(limit = 8): Promise<SessionSummary[]> {
  const { data, error } = await supabase
    .from('lab_sessions')
    .select('id, kind, slug, status, payload, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) return []
  return (data ?? []).map((r: Record<string, unknown>) => {
    const p = r.payload as LabSession
    return {
      id: r.id as string,
      kind: r.kind as string,
      slug: r.slug as string | null,
      label: p?.label ?? String(r.id),
      status: r.status as string,
      createdAt: r.created_at as string,
      price: p?.baseline?.normalized?.price ?? null,
      healedPrice: p?.healedPrice ?? null,
    }
  })
}
