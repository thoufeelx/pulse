'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatPrice, timeAgo, cn } from '@/lib/utils'
import { ExternalLink, Trash2, Eye, Loader2, ChevronRight, Clock, Zap, Shield, Tag } from 'lucide-react'

interface MonitorCardProps {
  monitor: any
  onView: () => void
  onDelete: () => void
  onRun?: () => void
  running?: boolean
}

export function MonitorCard({ monitor, onView, onDelete, onRun, running }: MonitorCardProps) {
  const sources = monitor.monitor_sources || []
  const allObs = sources.flatMap((s: any) => s.price_observations || [])
  const latestObs = [...allObs].sort((a: any, b: any) => new Date(b.observed_at).getTime() - new Date(a.observed_at).getTime())[0]
  const sourceTypes = sources.map((s: any) => s.source_type).join(', ')
  const avgHealth = sources.length ? Math.round(sources.reduce((a: number, s: any) => a + (s.health_score || 0), 0) / sources.length) : 0
  const activeCount = sources.filter((s: any) => s.status === 'HEALTHY' || s.status === 'RECOVERED').length

  return (
    <Card className="group relative overflow-hidden transition-all hover:shadow-xl hover:shadow-pulse-500/5 hover:border-pulse-500/40">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-pulse-500 to-violet-500" />
      
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{monitor.country}</span>
              {monitor.product_variants && (
                <Badge variant="outline" className="text-xs h-5 px-2">
                  {[monitor.product_variants.storage, monitor.product_variants.color].filter(Boolean).join(' / ') || 'Any'}
                </Badge>
              )}
            </div>
            <h3 className="font-semibold text-lg truncate pr-4">{monitor.products?.name}</h3>
            <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
              <span>{monitor.products?.brand}</span>
              {monitor.products?.model && <><span>·</span><span>{monitor.products.model}</span></>}
            </div>
          </div>
          <Badge variant={monitor.is_active ? 'success' : 'secondary'} className="flex items-center gap-1 shrink-0">
            {monitor.is_active ? <Zap className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
            {monitor.is_active ? 'Active' : 'Paused'}
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-3 pb-0">
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-muted/30">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
              <Tag className="w-3 h-3" /> Sources
            </div>
            <div className="font-medium text-sm">{sourceTypes || '—'}</div>
          </div>
          <div className="p-3 rounded-lg bg-muted/30">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
              <Shield className="w-3 h-3" /> Health
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-emerald-500 to-pulse-500 transition-all"
                  style={{ width: `${avgHealth}%` }}
                />
              </div>
              <span className="font-mono text-sm font-medium text-muted-foreground w-10 text-right">{avgHealth}%</span>
            </div>
          </div>
        </div>

        {latestObs && (
          <div className="p-3 rounded-lg bg-gradient-to-r from-pulse-500/10 to-violet-500/10 border border-pulse-500/25">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                  <ExternalLink className="w-3 h-3" /> Current Price
                </div>
                <div className="text-2xl font-bold text-pulse-300">{formatPrice(Number(latestObs.price), latestObs.currency)}</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-muted-foreground">Last check</div>
                <div className="font-medium text-sm">{timeAgo(latestObs.observed_at)}</div>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-2 pt-2 border-t border-pulse-500/20">
              <Badge variant={latestObs.availability === 'in_stock' ? 'success' : 'destructive'} className="text-xs">
                {latestObs.availability === 'in_stock' ? 'In Stock' : 'Out of Stock'}
              </Badge>
              <Badge variant="outline" className="text-xs">{latestObs.source}</Badge>
              <Badge variant="outline" className="text-xs">{latestObs.validation_status}</Badge>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 pt-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={onView}>
            <Eye className="w-4 h-4 mr-1" />View Details
          </Button>
          {onRun && (
            <Button variant="outline" size="sm" onClick={onRun} disabled={running}>
              {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onDelete} className="text-red-400 hover:text-red-300 hover:bg-red-500/10">
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function MonitorCardSkeleton() {
  return (
    <Card className="animate-pulse">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div>
            <div className="h-3 bg-muted rounded w-24 mb-2" />
            <div className="h-5 bg-muted rounded w-3/4" />
            <div className="h-4 bg-muted rounded w-1/2 mt-1" />
          </div>
          <div className="h-6 bg-muted rounded w-20" />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-muted/30"><div className="h-4 bg-muted rounded" /><div className="h-5 bg-muted rounded mt-1 w-1/2" /></div>
          <div className="p-3 rounded-lg bg-muted/30"><div className="h-4 bg-muted rounded" /><div className="h-3 bg-muted rounded mt-1" /></div>
        </div>
        <div className="p-3 rounded-lg bg-muted/30"><div className="h-8 bg-muted rounded" /><div className="h-4 bg-muted rounded mt-1 w-1/3" /></div>
        <div className="flex gap-2"><div className="flex-1 h-8 bg-muted rounded" /><div className="h-8 bg-muted rounded w-12" /><div className="h-8 bg-muted rounded w-12" /></div>
      </CardContent>
    </Card>
  )
}