'use client'

import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { ShoppingBag, Store, Globe, Check } from 'lucide-react'

interface SourceOption {
  type: string
  name: string
  description: string
  countries: string[]
}

interface SourceSelectorProps {
  sources: SourceOption[]
  selectedSources: { sourceType: string; sourceName: string; targetUrl: string; country: string }[]
  onToggle: (source: SourceOption, country: string) => void
  country: string
  demoStoreUrl?: string
  className?: string
}

const sourceIcons: Record<string, React.ReactNode> = {
  AMAZON: <ShoppingBag className="w-5 h-5" />,
  FLIPKART: <Store className="w-5 h-5" />,
  DEMO_STORE: <Globe className="w-5 h-5" />,
  CUSTOM: <Globe className="w-5 h-5" />,
}

const sourceColors: Record<string, string> = {
  AMAZON: 'text-orange-400 bg-orange-500/10 border-orange-500/25',
  FLIPKART: 'text-blue-400 bg-blue-500/10 border-blue-500/25',
  DEMO_STORE: 'text-pulse-300 bg-pulse-500/10 border-pulse-500/25',
  CUSTOM: 'text-slate-400 bg-muted border-border',
}

const sourceSelectedColors: Record<string, string> = {
  AMAZON: 'border-orange-500 bg-orange-500/15 ring-2 ring-orange-500/30',
  FLIPKART: 'border-blue-500 bg-blue-500/15 ring-2 ring-blue-500/30',
  DEMO_STORE: 'border-pulse-500 bg-pulse-500/15 ring-2 ring-pulse-500/30',
  CUSTOM: 'border-slate-400 bg-muted ring-2 ring-slate-500/30',
}

export function SourceSelector({
  sources,
  selectedSources,
  onToggle,
  country,
  demoStoreUrl,
  className,
}: SourceSelectorProps) {
  const isSourceSelected = (sourceType: string) => {
    return selectedSources.some(s => s.sourceType === sourceType)
  }

  const buildTargetUrl = (source: SourceOption): string => {
    if (source.type === 'DEMO_STORE') {
      return demoStoreUrl || 'https://demo.pulse.example.com'
    }
    if (source.type === 'AMAZON') {
      return `https://www.amazon.in`
    }
    if (source.type === 'FLIPKART') {
      return `https://www.flipkart.com`
    }
    return ''
  }

  return (
    <div className={cn('space-y-3', className)}>
      <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
        Available Sources
      </h4>
      <div className="grid gap-3">
        {sources.map((source) => {
          const available = source.countries.includes(country)
          const selected = isSourceSelected(source.type)
          
          return (
            <button
              key={source.type}
              onClick={() => {
                if (available) {
                  onToggle(source, country)
                }
              }}
              disabled={!available}
              className={cn(
                'w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all duration-200',
                !available && 'opacity-50 cursor-not-allowed',
                selected && sourceSelectedColors[source.type],
                !selected && sourceColors[source.type],
                available && !selected && 'hover:opacity-80'
              )}
            >
              <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center shrink-0', sourceColors[source.type])}>
                {sourceIcons[source.type]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium">{source.name}</div>
                <div className="text-sm text-muted-foreground">{source.description}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!available ? (
                  <Badge variant="secondary">Not available</Badge>
                ) : selected ? (
                  <Badge variant="success">
                    <Check className="w-3 h-3 mr-1" />
                    Selected
                  </Badge>
                ) : (
                  <Badge variant="outline">Available</Badge>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}