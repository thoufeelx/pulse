import { cn } from '@/lib/utils'
import { Loader2 } from 'lucide-react'

interface PriceDisplayProps {
  price: number | null
  currency?: string
  previousPrice?: number | null
  label?: string
  size?: 'sm' | 'md' | 'lg'
  showChange?: boolean
  className?: string
}

export function PriceDisplay({
  price,
  currency = 'INR',
  previousPrice,
  label,
  size = 'md',
  showChange = true,
  className,
}: PriceDisplayProps) {
  if (price === null) {
    return (
      <div className={cn('text-muted-foreground', className)}>
        <span className="text-sm">No data</span>
      </div>
    )
  }

  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price)

  const change = previousPrice !== null && previousPrice !== undefined
    ? price - previousPrice
    : null

  const sizeClasses = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-4xl',
  }

  return (
    <div className={cn('', className)}>
      {label && (
        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
          {label}
        </div>
      )}
      <div className="flex items-baseline gap-2">
        <span className={cn('font-semibold tracking-tight', sizeClasses[size])}>
          {formatted}
        </span>
        {showChange && change !== null && change !== 0 && (
          <span
            className={cn(
              'text-sm font-medium',
              change > 0 ? 'text-red-400' : 'text-emerald-400'
            )}
          >
            {change > 0 ? '+' : ''}{new Intl.NumberFormat('en-IN', {
              style: 'currency',
              currency,
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            }).format(change)}
          </span>
        )}
      </div>
    </div>
  )
}