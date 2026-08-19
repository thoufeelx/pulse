'use client'

import { useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatPrice } from '@/lib/utils'
import { cn } from '@/lib/utils'

interface PriceData {
  date: string
  price: number
  currency: string
  source: string
}

interface PriceChartProps {
  data: PriceData[]
  currency?: string
  className?: string
}

export function PriceChart({ data, currency = 'INR', className }: PriceChartProps) {
  const { minPrice, maxPrice, chartData } = useMemo(() => {
    if (data.length === 0) {
      return { minPrice: 0, maxPrice: 0, chartData: [] }
    }

    const prices = data.map(d => d.price)
    const min = Math.min(...prices)
    const max = Math.max(...prices)
    const range = max - min || 1

    const chart = data.map(d => ({
      ...d,
      normalized: ((d.price - min) / range) * 100,
    }))

    return { minPrice: min, maxPrice: max, chartData: chart }
  }, [data])

  if (data.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="text-base">Price History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
            No price data yet
          </div>
        </CardContent>
      </Card>
    )
  }

  const points = chartData.map((d, i) => {
    const x = (i / Math.max(chartData.length - 1, 1)) * 100
    const y = 100 - d.normalized
    return `${x},${y}`
  }).join(' ')

  const areaPoints = `0,100 ${points} 100,100`

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Price History</CardTitle>
          <Badge variant="secondary">{data.length} observations</Badge>
        </div>
        <CardDescription className="flex items-center gap-4">
          <span>Low: {formatPrice(minPrice, currency)}</span>
          <span>High: {formatPrice(maxPrice, currency)}</span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="relative h-48 w-full">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="chartGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgb(245, 158, 11)" stopOpacity="0.35" />
                <stop offset="100%" stopColor="rgb(139, 92, 246)" stopOpacity="0.05" />
              </linearGradient>
            </defs>
            
            <polygon
              points={areaPoints}
              fill="url(#chartGradient)"
              className="transition-all duration-500"
            />
            
            <polyline
              points={points}
              fill="none"
              stroke="rgb(245, 158, 11)"
              strokeWidth="0.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-all duration-500"
            />

            {chartData.map((d, i) => {
              const x = (i / Math.max(chartData.length - 1, 1)) * 100
              const y = 100 - d.normalized
              return (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r="1"
                  fill="rgb(245, 158, 11)"
                  className="opacity-0 hover:opacity-100 transition-opacity"
                >
                  <title>{formatPrice(d.price, d.currency)} - {d.date}</title>
                </circle>
              )
            })}
          </svg>

          <div className="absolute left-0 top-0 h-full flex flex-col justify-between text-xs text-muted-foreground py-1">
            <span>{formatPrice(maxPrice, currency)}</span>
            <span>{formatPrice(minPrice, currency)}</span>
          </div>
        </div>

        <div className="flex justify-between text-xs text-muted-foreground mt-2">
          <span>{data[0]?.date}</span>
          <span>{data[data.length - 1]?.date}</span>
        </div>
      </CardContent>
    </Card>
  )
}