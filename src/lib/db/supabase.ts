import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// Next.js patches global fetch and Data-Caches plain GETs, which served stale
// table reads inside server routes. Every query must bypass that cache.
const supabase = createClient(supabaseUrl, supabaseKey, {
  global: {
    fetch: (url, init) => fetch(url, { ...init, cache: 'no-store' }),
  },
})

export { supabase }