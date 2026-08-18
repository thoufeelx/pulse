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
  AMAZON: 'text-orange-600 bg-orange-50 border-orange-200',
  FLIPKART: 'text-blue-600 bg-blue-50 border-blue-200',
  DEMO_STORE: 'text-pulse-600 bg-pulse-50 border-pulse-200',
  CUSTOM: 'text-gray-600 bg-gray-50 border-gray-200',
}

const sourceSelectedColors: Record<string, string> = {
  AMAZON: 'border-orange-500 bg-orange-50 ring-2 ring-orange-200',
  FLIPKART: 'border-blue-500 bg-blue-50 ring-2 ring-blue-200',
  DEMO_STORE: 'border-pulse-500 bg-pulse-50 ring-2 ring-pulse-200',
  CUSTOM: 'border-gray-500 bg-gray-50 ring-2 ring-gray-200',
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