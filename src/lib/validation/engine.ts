import { supabase } from '@/lib/db/supabase'
import { validateObservation, ProductObservationInput } from './schemas'
import type { ValidationStatus } from '@/types'

type NormalizedPayload = ProductObservationInput & {
  monitorId: string
  monitorSourceId: string
  productId: string
  variantId?: string
  validationStatus: ValidationStatus
  validationErrors?: string[]
}

interface ValidationContext {
  monitorId: string
  monitorSourceId: string
  productId: string
  variantId?: string
  previousObservation?: {
    price: number
    currency: string
    availability: string
    observedAt: string
  }
}

interface ValidationResult {
  status: ValidationStatus
  errors: string[]
  warnings: string[]
  normalizedData: NormalizedPayload
}

const MAX_PRICE_CHANGE_RATIO = 2

export async function validateAndNormalizeObservation(
  rawData: unknown,
  context: ValidationContext
): Promise<ValidationResult> {
  const validation = validateObservation(rawData)
  
  if (!validation.success) {
    return {
      status: 'FAILED',
      errors: validation.errors || ['Invalid observation data'],
      warnings: [],
      normalizedData: {} as NormalizedPayload,
    }
  }

  const observation = validation.data!
  const errors: string[] = []
  const warnings: string[] = []

  if (observation.price <= 0) errors.push('Price must be positive')
  if (observation.currency.length !== 3) errors.push('Currency must be a 3-letter code')
  if (!['in_stock', 'out_of_stock', 'unknown'].includes(observation.availability)) {
    errors.push('Availability must be one of: in_stock, out_of_stock, unknown')
  }

  try { new URL(observation.productUrl) } catch { errors.push('Product URL must be valid') }
  try { new Date(observation.scrapedAt) } catch { errors.push('scrapedAt must be a valid ISO datetime') }

  if (context.previousObservation) {
    const priceChangeRatio = Math.abs(observation.price - context.previousObservation.price) / context.previousObservation.price
    if (priceChangeRatio > MAX_PRICE_CHANGE_RATIO) {
      warnings.push(`Price changed by ${(priceChangeRatio * 100).toFixed(1)}%; verification required`)
    }
    if (observation.currency !== context.previousObservation.currency) {
      warnings.push(`Currency changed from ${context.previousObservation.currency} to ${observation.currency}`)
    }
  }

  const finalStatus: ValidationStatus = errors.length > 0 ? 'FAILED' : warnings.length > 0 ? 'UNVERIFIED' : 'VERIFIED'

  return {
    status: finalStatus,
    errors,
    warnings,
    normalizedData: {
      ...observation,
      monitorSourceId: context.monitorSourceId,
      monitorId: context.monitorId,
      productId: context.productId,
      variantId: context.variantId,
      validationStatus: finalStatus,
      validationErrors: errors.length > 0 ? errors : undefined,
    },
  }
}

export async function getPreviousObservation(monitorSourceId: string) {
  const { data } = await supabase
    .from('price_observations')
    .select('price, currency, availability, observed_at')
    .eq('monitor_source_id', monitorSourceId)
    .eq('validation_status', 'VERIFIED')
    .order('observed_at', { ascending: false })
    .limit(1)
    .single()

  return data
}

export function generateHealingDescription(validationResult: ValidationResult): string {
  const parts: string[] = []
  if (validationResult.errors.length > 0) parts.push(`Validation failed: ${validationResult.errors.join('; ')}`)
  if (validationResult.warnings.length > 0) parts.push(`Warnings: ${validationResult.warnings.join('; ')}`)
  return parts.join(' | ') || 'Unknown extraction failure'
}

// Full prompt for Bright Data's AI repair. Constrains it to restore extraction
// WITHOUT changing the output schema — otherwise the healed data could never
// pass the same validation gate.
export function buildHealPrompt(failureReason: string): string {
  return (
    `${failureReason}. Fix the broken selector(s) only. REQUIRED output contract per listing: ` +
    'product_name (string), price (positive number, INR), availability (string), image_url (string), product_url (string). ' +
    'Do not rename, nest or remove these fields.'
  )
}