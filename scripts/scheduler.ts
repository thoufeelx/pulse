import { createClient } from '@supabase/supabase-js'
import cron from 'node-cron'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseServiceKey)
const apiBase = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

async function runDueMonitors() {
  const now = new Date().toISOString()

  const { data: monitors, error } = await supabase
    .from('monitors')
    .select(`
      id, frequency_minutes,
      monitor_sources!inner(id, scraper_collectors!inner(collector_id, status))
    `)
    .eq('is_active', true)
    .or(`next_run_at.is.null,next_run_at.lte.${now}`)

  if (error) {
    console.error('[SCHEDULER] Error fetching due monitors:', error)
    return
  }

  if (!monitors?.length) {
    console.log('[SCHEDULER] No monitors due')
    return
  }

  console.log(`[SCHEDULER] Running ${monitors.length} due monitor(s)`)

  for (const monitor of monitors) {
    const sources = (monitor as any).monitor_sources || []
    for (const source of sources) {
      const collector = source.scraper_collectors?.[0]
      if (collector?.status === 'active' && collector?.collector_id) {
        try {
          console.log(`[SCHEDULER] Running source ${source.id} (collector: ${collector.collector_id})`)
          const res = await fetch(`${apiBase}/api/internal/run-source`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${supabaseServiceKey}`,
            },
            body: JSON.stringify({ sourceId: source.id }),
          })
          const result = await res.json()
          console.log(`[SCHEDULER] Source ${source.id}: ${result.success ? 'OK' : 'FAILED'} - ${result.errors?.join(', ') || 'done'}`)
        } catch (e) {
          console.error(`[SCHEDULER] Error running source ${source.id}:`, e)
        }
      }
    }
  }
}

function startScheduler() {
  console.log('[SCHEDULER] Starting cron job (every minute)')
  cron.schedule('* * * * *', runDueMonitors)
}

if (require.main === module) {
  startScheduler()
  console.log('[SCHEDULER] Scheduler started. Press Ctrl+C to stop.')
  process.on('SIGINT', () => { console.log('\n[SCHEDULER] Stopping...'); process.exit(0) })
}

export { runDueMonitors, startScheduler }