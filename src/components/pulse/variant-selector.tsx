'use client'

import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Check } from 'lucide-react'

interface Variant {
  id: string
  storage?: string | null
  color?: string | null
  ram?: string | null
  size?: string | null
  sku?: string | null
}

interface VariantSelectorProps {
  variants: Variant[]
  selectedVariantId: string | null
  onSelect: (variantId: string | null) => void
  className?: string
}

export function VariantSelector({
  variants,
  selectedVariantId,
  onSelect,
  className,
}: VariantSelectorProps) {
  const storages = Array.from(new Set(variants.map(v => v.storage).filter(Boolean))) as string[]
  const colors = Array.from(new Set(variants.map(v => v.color).filter(Boolean))) as string[]
  const rams = Array.from(new Set(variants.map(v => v.ram).filter(Boolean))) as string[]

  const selectedVariant = variants.find(v => v.id === selectedVariantId)

  const filterVariants = (filters: { storage?: string | null; color?: string | null; ram?: string | null }) => {
    return variants.filter(v => {
      if (filters.storage && v.storage !== filters.storage) return false
      if (filters.color && v.color !== filters.color) return false
      if (filters.ram && v.ram !== filters.ram) return false
      return true
    })
  }

  const handleStorageSelect = (storage: string) => {
    const matching = filterVariants({ storage, color: selectedVariant?.color })
    if (matching.length > 0) {
      onSelect(matching[0].id)
    }
  }

  const handleColorSelect = (color: string) => {
    const matching = filterVariants({ storage: selectedVariant?.storage, color })
    if (matching.length > 0) {
      onSelect(matching[0].id)
    }
  }

  const handleRamSelect = (ram: string) => {
    const matching = filterVariants({ storage: selectedVariant?.storage, color: selectedVariant?.color, ram })
    if (matching.length > 0) {
      onSelect(matching[0].id)
    }
  }

  return (
    <div className={cn('space-y-6', className)}>
      {storages.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wider">
            Storage
          </h4>
          <div className="flex flex-wrap gap-2">
            {storages.map((storage) => {
              const isSelected = selectedVariant?.storage === storage
              return (
                <button
                  key={storage}
                  onClick={() => handleStorageSelect(storage)}
                  className={cn(
                    'px-4 py-2 rounded-lg border-2 text-sm font-medium transition-all duration-200',
                    isSelected
                      ? 'border-pulse-500 bg-pulse-500/10 text-pulse-300'
                      : 'border-border hover:border-pulse-500/40 hover:bg-muted'
                  )}
                >
                  <span className="flex items-center gap-2">
                    {storage}
                    {isSelected && <Check className="w-4 h-4" />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {colors.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wider">
            Color
          </h4>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => {
              const isSelected = selectedVariant?.color === color
              return (
                <button
                  key={color}
                  onClick={() => handleColorSelect(color)}
                  className={cn(
                    'px-4 py-2 rounded-lg border-2 text-sm font-medium transition-all duration-200',
                    isSelected
                      ? 'border-pulse-500 bg-pulse-500/10 text-pulse-300'
                      : 'border-border hover:border-pulse-500/40 hover:bg-muted'
                  )}
                >
                  <span className="flex items-center gap-2">
                    {color}
                    {isSelected && <Check className="w-4 h-4" />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {rams.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wider">
            RAM
          </h4>
          <div className="flex flex-wrap gap-2">
            {rams.map((ram) => {
              const isSelected = selectedVariant?.ram === ram
              return (
                <button
                  key={ram}
                  onClick={() => handleRamSelect(ram)}
                  className={cn(
                    'px-4 py-2 rounded-lg border-2 text-sm font-medium transition-all duration-200',
                    isSelected
                      ? 'border-pulse-500 bg-pulse-500/10 text-pulse-300'
                      : 'border-border hover:border-pulse-500/40 hover:bg-muted'
                  )}
                >
                  <span className="flex items-center gap-2">
                    {ram}
                    {isSelected && <Check className="w-4 h-4" />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {selectedVariant && (
        <div className="p-4 rounded-lg bg-pulse-500/10 border border-pulse-500/25">
          <div className="text-sm text-pulse-300 font-medium">Selected Variant</div>
          <div className="mt-1 font-semibold">
            {[selectedVariant.storage, selectedVariant.color, selectedVariant.ram]
              .filter(Boolean)
              .join(' / ')}
          </div>
          {selectedVariant.sku && (
            <div className="mt-1 text-xs text-muted-foreground">
              SKU: {selectedVariant.sku}
            </div>
          )}
        </div>
      )}
    </div>
  )
}