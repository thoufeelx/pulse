import { headers } from 'next/headers'

/**
 * Absolute base URL of whichever origin is currently serving the request.
 * Bright Data's collector validates extracted image fields as URLs and fails
 * the whole item on relative paths ("src should be valid URL"), so store
 * images are stored as plain paths and absolutized at render time — against
 * the incoming host. Browsers on any deployment (and the collector crawling
 * production) therefore always get valid, reachable absolute URLs.
 *
 * Server-only: reads request headers, so it must never be imported from a
 * client component.
 */
export async function getSiteOrigin(): Promise<string> {
  try {
    const h = await headers()
    const host = h.get('x-forwarded-host') ?? h.get('host')
    if (host) {
      const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https')
      return `${proto}://${host}`
    }
  } catch {
    // No request scope (cron/background) — fall through to configured origin.
  }
  return configuredOrigin()
}

export function configuredOrigin(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL || process.env.STORE_BASE_URL
  if (explicit) return explicit.replace(/\/$/, '')
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL.replace(/\/$/, '')}`
  return 'https://pulse-v1-beige.vercel.app'
}

/** Presentable src for stored image paths — absolute per serving origin. */
export function absolutizeWith(src: string | null | undefined, origin: string): string | null {
  const trimmed = src?.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `${origin}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`
}
