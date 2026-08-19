import { z } from 'zod'

export const ProductObservationSchema = z.object({
  productName: z.string().min(1, 'Product name is required'),
  brand: z.string().optional(),
  model: z.string().optional(),
  variant: z.string().optional(),
  color: z.string().optional(),
  price: z.number().positive('Price must be a positive number'),
  currency: z.string().length(3, 'Currency must be a 3-letter code').default('INR'),
  availability: z.enum(['in_stock', 'out_of_stock', 'unknown']),
  imageUrl: z.string().url('Image URL must be valid').optional().or(z.literal('')),
  productUrl: z.string().url('Product URL must be valid'),
  source: z.string().min(1, 'Source is required'),
  scrapedAt: z.string().datetime('scrapedAt must be a valid ISO datetime'),
  rawData: z.record(z.unknown()).optional(),
})

export const AlertSchema = z.object({
  monitorId: z.string().min(1),
  email: z.string().email('Invalid email address'),
  targetPrice: z.number().positive('Target price must be positive'),
  currency: z.string().length(3).default('INR'),
})

export const MonitorCreateSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1).optional(),
  country: z.string().min(1).default('India'),
  name: z.string().optional(),
  frequencyMinutes: z.number().int().positive().default(60),
  sources: z.array(z.object({
    sourceType: z.enum(['AMAZON', 'FLIPKART', 'WEB']),
    sourceName: z.string().min(1),
    targetUrl: z.string().url(),
    country: z.string().min(1),
  })).min(1, 'At least one source is required'),
})

export type ProductObservationInput = z.infer<typeof ProductObservationSchema>
export type AlertInput = z.infer<typeof AlertSchema>
export type MonitorCreateInput = z.infer<typeof MonitorCreateSchema>

export function validateObservation(data: unknown): { success: boolean; data?: ProductObservationInput; errors?: string[] } {
  const result = ProductObservationSchema.safeParse(data)
  if (result.success) return { success: true, data: result.data }
  return { success: false, errors: result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`) }
}