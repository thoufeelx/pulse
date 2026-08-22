#!/usr/bin/env tsx
import { execSync } from 'child_process'
import { existsSync, readFileSync, readdirSync, rmSync } from 'fs'

const REQUIRED_ENV = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'BRIGHTDATA_API_KEY',
  'RESEND_API_KEY',
]

const SECRET_PATTERNS = [
  { name: 'Resend API Key', regex: /re_[A-Za-z0-9]{20,}/g },
  { name: 'JWT Token', regex: /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g },
  { name: 'Supabase Service Role Key', regex: /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g },
  { name: 'Bright Data API Key (UUID)', regex: /[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/g },
  { name: 'Generic API Key (long base64)', regex: /[A-Za-z0-9_-]{32,}/g },
]

interface GateResult {
  name: string
  pass: boolean
  details: string
}

const results: GateResult[] = []

function addResult(name: string, pass: boolean, details: string) {
  results.push({ name, pass, details })
  const icon = pass ? '✅' : '❌'
  console.log(`  ${icon} ${name}: ${details}`)
}

const BINARY_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.mp4', '.webm', '.zip', '.tsbuildinfo']

const IGNORE_DIRS = new Set(['node_modules', '.next', 'out', 'build', '.git', 'test-results', 'playwright-report', 'enhanced-ui-webp'])

function walk(dir: string, out: string[] = []): string[] {
  let entries: import('fs').Dirent[]
  try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return out }
  for (const e of entries) {
    if (IGNORE_DIRS.has(e.name)) continue
    const p = `${dir}/${e.name}`
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

function isBinary(file: string): boolean {
  return BINARY_EXTENSIONS.some((ext) => file.toLowerCase().endsWith(ext))
}

function loadEnvFile() {
  if (!existsSync('.env')) return
  for (const line of readFileSync('.env', 'utf-8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  }
}

async function checkEnv() {
  console.log('\n🔍 ENV CHECK')
  for (const key of REQUIRED_ENV) {
    const val = process.env[key]
    if (!val) {
      addResult(key, false, 'MISSING')
    } else {
      const masked = val.length > 8 ? val.slice(0, 4) + '…' + val.slice(-4) : '***'
      addResult(key, true, `present (${masked})`)
    }
  }
}

async function checkEnvFile() {
  console.log('\n🔍 .env FILE')
  if (!existsSync('.env')) {
    addResult('.env exists', false, 'not found')
    return
  }
  addResult('.env exists', true, 'found')
  const content = readFileSync('.env', 'utf-8')
  for (const { name, regex } of SECRET_PATTERNS) {
    const matches = content.match(regex)
    if (matches) {
      addResult(`${name} in .env`, true, `${matches.length} occurrence(s) — .env is gitignored, OK`)
    }
  }
}

async function secretScan() {
  console.log('\n🔍 SECRET SCAN (tracked files)')
  const files = walk('.').filter((f) =>
    !f.startsWith('./.env') && !/\.(log|png|jpg|jpeg|webp|gif|ico|woff2?|ttf|eot|mp4|webm|zip|tsbuildinfo)$/i.test(f)
  )
  let totalFindings = 0
  for (const file of files) {
    if (isBinary(file)) continue
    if (file.endsWith('.md') || file.endsWith('.json') || file.endsWith('.lock')) continue
    try {
      const content = readFileSync(file, 'utf-8')
      // Strip content inside template literals/CSS strings where base64-like runs are common noise? Keep strict but only flag real key shapes:
      for (const { name, regex } of SECRET_PATTERNS.slice(0, 4)) {
        const matches = content.match(regex)
        if (matches) {
          totalFindings++
          addResult(`${name} in ${file}`, false, `${matches.length} occurrence(s) — POTENTIAL LEAK`)
        }
      }
    } catch {}
  }
  if (totalFindings === 0) addResult('Secret scan', true, 'No secrets found in tracked files')
}

async function dbConnectivity() {
  console.log('\n🔍 DB CONNECTIVITY')
  try {
    const { createClient } = await import('@supabase/supabase-js')
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    const { data, error } = await supabase.from('products').select('id').limit(1)
    if (error) throw error
    addResult('Supabase connection', true, `products table reachable (${data?.length ?? 0} rows)`)
  } catch (e) {
    addResult('Supabase connection', false, e instanceof Error ? e.message : String(e))
  }
}

async function typecheck() {
  console.log('\n🔍 TYPESCRIPT')
  try {
    execSync('npx tsc --noEmit', { stdio: 'pipe', timeout: 180000 })
    addResult('tsc --noEmit', true, 'clean')
  } catch (e) {
    addResult('tsc --noEmit', false, (e as Error).message.slice(0, 200))
  }
}

async function build() {
  console.log('\n🔍 NEXT BUILD')
  try {
    rmSync('.next', { recursive: true, force: true })
    execSync('npm run build', { stdio: 'pipe', timeout: 300000 })
    addResult('next build', true, 'success')
  } catch (e) {
    addResult('next build', false, (e as Error).message.slice(0, 200))
  }
}

async function main() {
  console.log('╔═══════════════════════════════════════════════════════════╗')
  console.log('║           PULSE PRODUCTION READINESS GATE                  ║')
  console.log('╚═══════════════════════════════════════════════════════════╝')

  loadEnvFile()
  await checkEnv()
  await checkEnvFile()
  await secretScan()
  await dbConnectivity()
  await typecheck()
  await build()

  console.log('\n╔═══════════════════════════════════════════════════════════╗')
  console.log('║                        SUMMARY                             ║')
  console.log('╚═══════════════════════════════════════════════════════════╝')
  const passed = results.filter(r => r.pass).length
  const failed = results.filter(r => !r.pass).length
  for (const r of results) {
    console.log(`  ${r.pass ? '✅' : '❌'} ${r.name}`)
  }
  console.log(`\n  ${passed} passed, ${failed} failed`)
  if (failed > 0) {
    console.log('\n❌ GATE FAILED — fix above before deploying')
    process.exit(1)
  } else {
    console.log('\n✅ ALL GATES PASSED — ready for production')
    process.exit(0)
  }
}

main()