import { createClient } from '@supabase/supabase-js'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function main() {
  console.log('[Worker] Starting monitor run...')
  const { data: monitors } = await supabase
    .from('monitors').select('*, monitor_sources(*, scraper_collectors(*))')
    .eq('is_active', true)
    .or('next_run_at.is.null,next_run_at.lte.' + new Date().toISOString())

  if (!monitors?.length) { console.log('[Worker] No active monitors'); return }
  console.log(`[Worker] Found ${monitors.length} active monitors`)

  for (const monitor of monitors) {
    for (const source of (monitor as any).monitor_sources || []) {
      if (source.scraper_collectors?.length > 0) {
        console.log(`[Worker] Running: ${source.source_name}`)
        const { runMonitorSource } = await import('../src/lib/monitoring/engine')
        try { await runMonitorSource(source.id) } catch (e) { console.error(`[Worker] Error:`, e) }
      }
    }
  }
  console.log('[Worker] Done')
}

main().catch(e => { console.error(e); process.exit(1) })