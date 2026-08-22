export type SourceType = 'AMAZON' | 'FLIPKART' | 'WEB'
export type MonitorSourceStatus = 'HEALTHY' | 'DEGRADED' | 'HEALING' | 'VERIFYING' | 'RECOVERED' | 'FAILED' | 'FAILED_PERMANENTLY'
export type ValidationStatus = 'VERIFIED' | 'UNVERIFIED' | 'FAILED'

export interface Product {
  id: string
  name: string
  brand: string | null
  model: string | null
  description: string | null
  image_url: string | null
  specifications: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export interface ProductVariant {
  id: string
  product_id: string
  storage: string | null
  color: string | null
  ram: string | null
  size: string | null
  sku: string | null
  attributes: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export interface Monitor {
  id: string
  user_id: string
  product_id: string
  variant_id: string | null
  country: string
  name: string | null
  is_active: boolean
  frequency_minutes: number
  last_run_at: string | null
  next_run_at: string | null
  created_at: string
  updated_at: string
}

export interface MonitorSource {
  id: string
  monitor_id: string
  source_type: SourceType
  source_name: string
  target_url: string
  country: string
  collector_id: string | null
  status: MonitorSourceStatus
  health_score: number
  last_run_at: string | null
  last_success_at: string | null
  last_failure_at: string | null
  last_healed_at: string | null
  healing_attempts: number
  config: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export interface ScraperCollector {
  id: string
  monitor_source_id: string
  collector_id: string
  source: string
  target_url: string
  status: string
  last_run_at: string | null
  last_success_at: string | null
  last_failure_at: string | null
  last_healed_at: string | null
  healing_attempts: number
  config: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export interface PriceObservation {
  id: string
  monitor_id: string
  monitor_source_id: string
  product_id: string
  variant_id: string | null
  price: number
  currency: string
  availability: string
  image_url: string | null
  product_url: string
  source: string
  observed_at: string
  validation_status: ValidationStatus
  raw_data: Record<string, unknown> | null
  validation_errors: string[] | null
  created_at: string
}

export interface ScrapeRun {
  id: string
  monitor_source_id: string
  collector_id: string | null
  status: string
  started_at: string
  completed_at: string | null
  duration_ms: number | null
  items_found: number | null
  validation_status: ValidationStatus | null
  error_message: string | null
  raw_response: Record<string, unknown> | null
  created_at: string
}

export interface HealingEvent {
  id: string
  monitor_source_id: string
  collector_id: string
  trigger_reason: string
  failure_details: Record<string, unknown>
  healing_request: string | null
  healing_response: Record<string, unknown> | null
  repair_approved: boolean
  verification_result: ValidationStatus | null
  status: string
  started_at: string
  completed_at: string | null
  created_at: string
}

export interface Alert {
  id: string
  user_id: string
  monitor_id: string
  email: string
  target_price: number
  currency: string
  status: 'ACTIVE' | 'TRIGGERED' | 'DISABLED'
  triggered_at: string | null
  type?: 'PRICE_DROP' | 'PRICE_INCREASE' | 'BACK_IN_STOCK' | 'OUT_OF_STOCK' | string | null
  webhook_url?: string | null
  variant?: string | null
  color?: string | null
  created_at: string
  updated_at: string
}

export interface NotificationEvent {
  id: string
  alert_id: string
  email: string
  type: string
  status: 'PENDING' | 'SENT' | 'FAILED'
  provider: string | null
  provider_message_id: string | null
  sent_at: string | null
  error: string | null
  created_at: string
}

export interface ProductObservation {
  productName: string
  brand?: string
  model?: string
  variant?: string
  color?: string
  price: number
  currency: string
  availability: 'in_stock' | 'out_of_stock' | 'unknown'
  imageUrl?: string
  productUrl: string
  source: string
  scrapedAt: string
  rawData?: Record<string, unknown>
}

export interface MonitorRunResult {
  success: boolean
  observations: PriceObservation[]
  errors: string[]
  healingTriggered: boolean
  healingEventId?: string
}