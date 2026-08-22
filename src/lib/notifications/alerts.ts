import { Resend } from 'resend'
import { supabase } from '@/lib/db/supabase'
import type { PriceObservation } from '@/types'

interface WebhookPayload {
  alert_type: string | null
  product: string
  variant: string
  current_price: number
  target_price: number | null
  currency: string
  availability: string
  source: string
  url: string
  timestamp: string
}

const RESEND_API_KEY = process.env.RESEND_API_KEY
// Resend's sandbox sender works without domain verification; set RESEND_FROM_EMAIL
// to a verified domain in production.
const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'PULSE <onboarding@resend.dev>'
const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null

interface AlertEmailData {
  productName: string
  variant?: string
  color?: string
  currentPrice: number
  previousPrice: number
  targetPrice: number
  currency: string
  source: string
  productUrl: string
  observedAt: string
  alertType: 'price_drop' | 'price_increase' | 'back_in_stock' | 'out_of_stock'
}

async function sendPriceAlertEmail(email: string, data: AlertEmailData): Promise<{ success: boolean; messageId?: string; error?: string }> {
  if (!resend) { console.warn('[Resend] Not configured'); return { success: false, error: 'Not configured' } }

  const fmt = (p: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: data.currency, minimumFractionDigits: 0 }).format(p)
  const variantParts = [data.variant, data.color].filter(Boolean).join(' / ')
  const productName = variantParts ? `${data.productName} (${variantParts})` : data.productName

  const typeConfig = {
    price_drop: { label: 'Price Dropped', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0', icon: '⬇' },
    price_increase: { label: 'Price Increased', color: '#dc2626', bg: '#fef2f2', border: '#fecaca', icon: '⬆' },
    back_in_stock: { label: 'Back in Stock', color: '#0ea5e9', bg: '#eff6ff', border: '#bfdbfe', icon: '✓' },
    out_of_stock: { label: 'Out of Stock', color: '#f59e0b', bg: '#fffbeb', border: '#fde68a', icon: '✗' },
  }[data.alertType]

  try {
    const result = await resend.emails.send({
      from: RESEND_FROM_EMAIL, to: email,
      subject: `PULSE Alert: ${productName} - ${typeConfig.label}`,
      html: `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.6;color:#1f2937;max-width:600px;margin:0 auto;padding:20px;">
        <div style="background:linear-gradient(135deg,${typeConfig.color},${typeConfig.color}dd);padding:32px;border-radius:12px 12px 0 0;"><h1 style="color:white;margin:0;font-size:24px;">${typeConfig.icon} PULSE Alert: ${typeConfig.label}</h1></div>
        <div style="background:#fafafa;padding:32px;border-radius:0 0 12px 12px;border:1px solid #e5e7eb;border-top:none;">
          <div style="background:white;padding:24px;border-radius:8px;border:1px solid #e5e7eb;margin-bottom:24px;">
            <h2 style="margin:0 0 16px;font-size:18px;">${productName}</h2>
            <div style="background:${typeConfig.bg};padding:16px;border-radius:8px;border:1px solid ${typeConfig.border};display:flex;justify-content:space-between;">
              <div><p style="margin:0;font-size:14px;color:${typeConfig.color};">Current Price</p><p style="margin:4px 0 0;font-size:28px;font-weight:700;color:${typeConfig.color};">${data.alertType === 'out_of_stock' ? 'N/A' : fmt(data.currentPrice)}</p></div>
              <div style="text-align:right;"><p style="margin:0;font-size:14px;color:#166534;">Your Target</p><p style="margin:4px 0 0;font-size:20px;font-weight:600;">${fmt(data.targetPrice)}</p></div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:24px;">
            <div style="background:white;padding:16px;border-radius:8px;border:1px solid #e5e7eb;"><p style="margin:0 0 4px;font-size:12px;color:#6b7280;">PREVIOUS</p><p style="margin:0;font-size:18px;font-weight:600;">${fmt(data.previousPrice)}</p></div>
            <div style="background:white;padding:16px;border-radius:8px;border:1px solid #e5e7eb;"><p style="margin:0 0 4px;font-size:12px;color:#6b7280;">SOURCE</p><p style="margin:0;font-size:18px;font-weight:600;">${data.source}</p></div>
          </div>
          <a href="${data.productUrl}" style="display:inline-block;background:${typeConfig.color};color:white;padding:14px 24px;border-radius:8px;text-decoration:none;font-weight:600;">View Product</a>
          <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;">
          <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">PULSE Price Monitoring &bull; ${new Date(data.observedAt).toLocaleString()}</p>
        </div></body></html>`,
    })
    return { success: true, messageId: result.data?.id }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
  }
}

async function sendWebhook(webhookUrl: string, payload: WebhookPayload): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) return { success: false, error: `HTTP ${res.status}` }
    return { success: true }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
  }
}

export async function checkAndTriggerAlerts(observation: PriceObservation): Promise<void> {
  if (observation.validation_status !== 'VERIFIED') return

  const { data: alerts } = await supabase
    .from('alerts')
    .select('*')
    .eq('monitor_id', observation.monitor_id)
    .eq('status', 'ACTIVE')

  if (!alerts?.length) return

  for (const alert of alerts) {
    let shouldTrigger = false
    let alertType: AlertEmailData['alertType'] = 'price_drop'

    if (alert.type === 'PRICE_DROP' && alert.target_price && observation.price <= alert.target_price) {
      shouldTrigger = true
      alertType = 'price_drop'
    } else if (alert.type === 'PRICE_INCREASE' && alert.target_price && observation.price >= alert.target_price) {
      shouldTrigger = true
      alertType = 'price_increase'
    } else if (alert.type === 'BACK_IN_STOCK' && observation.availability === 'in_stock') {
      shouldTrigger = true
      alertType = 'back_in_stock'
    } else if (alert.type === 'OUT_OF_STOCK' && observation.availability === 'out_of_stock') {
      shouldTrigger = true
      alertType = 'out_of_stock'
    }

    if (!shouldTrigger) continue

    const variantParts = [alert.variant, alert.color].filter(Boolean).join(' / ')

    const { data: notif } = await supabase.from('notification_events').insert({
      alert_id: alert.id, email: alert.email, webhook_url: alert.webhook_url, type: alert.type, status: 'PENDING', provider: 'resend',
    }).select().single()

    const { data: monitor } = await supabase
      .from('monitors')
      .select('products(name), product_variants(storage, color)')
      .eq('id', observation.monitor_id)
      .single()

    const monitorRow = monitor as unknown as {
      products?: { name?: string }
      product_variants?: { storage?: string; color?: string }
    } | null
    const productName = monitorRow?.products?.name || 'Product'
    const variant = monitorRow?.product_variants?.storage
    const color = monitorRow?.product_variants?.color

    const emailPayload: AlertEmailData = {
      productName, variant, color,
      currentPrice: observation.price, previousPrice: observation.price,
      targetPrice: alert.target_price || 0, currency: observation.currency,
      source: observation.source, productUrl: observation.product_url,
      observedAt: observation.observed_at, alertType,
    }

    const emailResult = await sendPriceAlertEmail(alert.email, emailPayload)
    const webhookResult = alert.webhook_url ? await sendWebhook(alert.webhook_url, {
      alert_type: alert.type ?? null,
      product: productName,
      variant: variantParts,
      current_price: observation.price,
      target_price: alert.target_price ?? null,
      currency: observation.currency,
      availability: observation.availability,
      source: observation.source,
      url: observation.product_url,
      timestamp: observation.observed_at,
    }) : { success: true as const }

    const emailOk = emailResult.success
    const webhookOk = webhookResult.success
    const finalStatus = emailOk || webhookOk ? 'SENT' : 'FAILED'

    await supabase.from('notification_events').update({
      status: finalStatus,
      provider_message_id: emailResult.messageId,
      error: !emailOk ? emailResult.error : !webhookOk ? webhookResult.error : null,
      sent_at: new Date().toISOString(),
    }).eq('id', notif.id)

    if (emailOk || webhookOk) {
      await supabase.from('alerts').update({ status: 'TRIGGERED', triggered_at: new Date().toISOString() }).eq('id', alert.id)
      console.log(`[PULSE] Alert triggered: ${alert.type} for ${alert.email}`)
    } else {
      console.error(`[PULSE] Alert failed: ${emailResult.error}, ${webhookResult.error}`)
    }
  }
}