import { Resend } from 'resend'
import { supabase } from '@/lib/db/supabase'

const RESEND_API_KEY = process.env.RESEND_API_KEY
const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'PULSE <alerts@pulse.example.com>'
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
}

async function sendPriceAlertEmail(email: string, data: AlertEmailData) {
  if (!resend) { console.warn('[Resend] Not configured'); return { success: false, error: 'Not configured' } }

  const fmt = (p: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: data.currency, minimumFractionDigits: 0 }).format(p)
  const variantParts = [data.variant, data.color].filter(Boolean).join(' / ')
  const productName = variantParts ? `${data.productName} (${variantParts})` : data.productName

  try {
    const result = await resend.emails.send({
      from: RESEND_FROM_EMAIL, to: email,
      subject: `PULSE Alert: ${data.productName} dropped to ${fmt(data.currentPrice)}`,
      html: `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.6;color:#1f2937;max-width:600px;margin:0 auto;padding:20px;">
        <div style="background:linear-gradient(135deg,#0ea5e9,#0284c7);padding:32px;border-radius:12px 12px 0 0;"><h1 style="color:white;margin:0;font-size:24px;">PULSE Price Alert</h1></div>
        <div style="background:#fafafa;padding:32px;border-radius:0 0 12px 12px;border:1px solid #e5e7eb;border-top:none;">
          <div style="background:white;padding:24px;border-radius:8px;border:1px solid #e5e7eb;margin-bottom:24px;">
            <h2 style="margin:0 0 16px;font-size:18px;">${productName}</h2>
            <div style="background:#f0fdf4;padding:16px;border-radius:8px;border:1px solid #bbf7d0;display:flex;justify-content:space-between;">
              <div><p style="margin:0;font-size:14px;color:#166534;">Current Price</p><p style="margin:4px 0 0;font-size:28px;font-weight:700;color:#16a34a;">${fmt(data.currentPrice)}</p></div>
              <div style="text-align:right;"><p style="margin:0;font-size:14px;color:#166534;">Your Target</p><p style="margin:4px 0 0;font-size:20px;font-weight:600;">${fmt(data.targetPrice)}</p></div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:24px;">
            <div style="background:white;padding:16px;border-radius:8px;border:1px solid #e5e7eb;"><p style="margin:0 0 4px;font-size:12px;color:#6b7280;">PREVIOUS</p><p style="margin:0;font-size:18px;font-weight:600;">${fmt(data.previousPrice)}</p></div>
            <div style="background:white;padding:16px;border-radius:8px;border:1px solid #e5e7eb;"><p style="margin:0 0 4px;font-size:12px;color:#6b7280;">SOURCE</p><p style="margin:0;font-size:18px;font-weight:600;">${data.source}</p></div>
          </div>
          <a href="${data.productUrl}" style="display:inline-block;background:#0ea5e9;color:white;padding:14px 24px;border-radius:8px;text-decoration:none;font-weight:600;">View Product</a>
          <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;">
          <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">PULSE Price Monitoring</p>
        </div></body></html>`,
    })
    return { success: true, messageId: result.data?.id }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
  }
}

export async function checkAndTriggerAlerts(observation: any): Promise<void> {
  if (observation.validation_status !== 'VERIFIED') return

  const { data: alerts } = await supabase
    .from('alerts')
    .select('*')
    .eq('monitor_id', observation.monitor_id)
    .eq('status', 'ACTIVE')
    .lte('target_price', observation.price)

  if (!alerts?.length) return

  for (const alert of alerts) {
    const { data: notif } = await supabase.from('notification_events').insert({
      alert_id: alert.id, email: alert.email, type: 'price_drop', status: 'PENDING', provider: 'resend',
    }).select().single()

    const { data: monitor } = await supabase
      .from('monitors')
      .select('products(name), product_variants(storage, color)')
      .eq('id', observation.monitor_id)
      .single()

    const productName = (monitor as any)?.products?.name || 'Product'
    const variant = (monitor as any)?.product_variants?.storage
    const color = (monitor as any)?.product_variants?.color

    const emailResult = await sendPriceAlertEmail(alert.email, {
      productName, variant, color,
      currentPrice: observation.price, previousPrice: observation.price,
      targetPrice: alert.target_price, currency: observation.currency,
      source: observation.source, productUrl: observation.product_url,
      observedAt: observation.observed_at,
    })

    if (emailResult.success) {
      await supabase.from('notification_events').update({
        status: 'SENT', provider_message_id: emailResult.messageId, sent_at: new Date().toISOString(),
      }).eq('id', notif.id)
      await supabase.from('alerts').update({ status: 'TRIGGERED', triggered_at: new Date().toISOString() }).eq('id', alert.id)
      console.log(`[PULSE] Alert triggered for ${alert.email}`)
    } else {
      await supabase.from('notification_events').update({ status: 'FAILED', error: emailResult.error }).eq('id', notif.id)
    }
  }
}