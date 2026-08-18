'use client'

import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { timeAgo, formatPrice } from '@/lib/utils'
import { Activity, AlertTriangle, CheckCircle2, Loader2, XCircle, Shield } from 'lucide-react'

interface SourceHealthProps {
  sourceName: string
  sourceType: string
  status: string
  healthScore: number
  lastRunAt: string | null
  lastSuccessAt: string | null
  lastFailureAt: string | null
  lastHealedAt: string | null
  healingAttempts: number
  lastObservation?: {
    price: number
    currency: string
    availability: string
    observedAt: string
    validationStatus: string
  } | null
  className?: string
}

const statusConfig: Record<string, { icon: React.ReactNode; label: string; badgeVariant: 'success' | 'warning' | 'error' | 'info' | 'pulse' }> = {
  HEALTHY: {
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
    label: 'Healthy',
    badgeVariant: 'success',
  },
  DEGRADED: {
    icon: <AlertTriangle className="w-4 h-4 text-amber-500" />,
    label: 'Degraded',
    badgeVariant: 'warning',
  },
  HEALING: {
    icon: <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />,
    label: 'Healing...',
    badgeVariant: 'info',
  },
  VERIFYING: {
    icon: <Shield className="w-4 h-4 text-blue-500 animate-pulse" />,
    label: 'Verifying...',
    badgeVariant: 'info',
  },
  RECOVERED: {
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
    label: 'Recovered',
    badgeVariant: 'success',
  },
  FAILED: {
    icon: <XCircle className="w-4 h-4 text-red-500" />,
    label: 'Failed',
    badgeVariant: 'error',
  },
  FAILED_PERMANENTLY: {
    icon: <XCircle className="w-4 h-4 text-red-700" />,
    label: 'Permanently Failed',
    badgeVariant: 'error',
  },
}

export function SourceHealth({
  sourceName,
  sourceType,
  status,
  healthScore,
  lastRunAt,
  lastSuccessAt,
  lastFailureAt,
  lastHealedAt,
  healingAttempts,
  lastObservation,
  className,
}: SourceHealthProps) {
  const config = statusConfig[status] || statusConfig.HEALTHY

  return (
    <div className={cn(
      'rounded-lg border p-4 transition-all duration-200',
      status === 'HEALTHY' && 'border-emerald-200 bg-emerald-50/50',
      status === 'DEGRADED' && 'border-amber-200 bg-amber-50/50',
      status === 'HEALING' && 'border-blue-200 bg-blue-50/50',
      status === 'VERIFYING' && 'border-blue-200 bg-blue-50/50',
      status === 'RECOVERED' && 'border-emerald-200 bg-emerald-50/50',
      status === 'FAILED' && 'border-red-200 bg-red-50/50',
      status === 'FAILED_PERMANENTLY' && 'border-red-200 bg-red-50/50',
      className
    )}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-muted-foreground" />
          <span className="font-medium">{sourceName}</span>
        </div>
        <Badge variant={config.badgeVariant}>
          <span className="flex items-center gap-1">
            {config.icon}
            {config.label}
          </span>
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <span className="text-muted-foreground text-xs">Health Score</span>
          <div className="flex items-center gap-2 mt-1">
            <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-500',
                  healthScore >= 80 && 'bg-emerald-500',
                  healthScore >= 50 && healthScore < 80 && 'bg-amber-500',
                  healthScore < 50 && 'bg-red-500'
                )}
                style={{ width: `${healthScore}%` }}
              />
            </div>
            <span className="text-xs font-medium">{healthScore}</span>
          </div>
        </div>

        <div>
          <span className="text-muted-foreground text-xs">Last Checked</span>
          <div className="mt-1 text-sm">
            {lastRunAt ? timeAgo(lastRunAt) : 'Never'}
          </div>
        </div>

        <div>
          <span className="text-muted-foreground text-xs">Last Success</span>
          <div className="mt-1 text-sm">
            {lastSuccessAt ? timeAgo(lastSuccessAt) : 'Never'}
          </div>
        </div>

        <div>
          <span className="text-muted-foreground text-xs">Healing Attempts</span>
          <div className="mt-1 text-sm">
            {healingAttempts}
            {lastHealedAt && (
              <span className="text-muted-foreground ml-1">
                (last: {timeAgo(lastHealedAt)})
              </span>
            )}
          </div>
        </div>
      </div>

      {lastObservation && (
        <div className="mt-3 pt-3 border-t border-gray-200">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Latest Observation</span>
            <div className="flex items-center gap-3">
              <span className="font-medium">
                {formatPrice(lastObservation.price, lastObservation.currency)}
              </span>
              <Badge variant={lastObservation.validationStatus === 'VERIFIED' ? 'success' : lastObservation.validationStatus === 'FAILED' ? 'error' : 'warning'}>
                {lastObservation.validationStatus}
              </Badge>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}