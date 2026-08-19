'use client'

import { useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatPrice, formatDate } from '@/lib/utils'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CalendarEntry {
  date: string
  price: number
  currency: string
  count: number
}

interface CalendarViewProps {
  data: CalendarEntry[]
  currency?: string
  className?: string
}

export function CalendarView({ data, currency = 'INR', className }: CalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date())

  const year = currentMonth.getFullYear()
  const month = currentMonth.getMonth()

  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const startPad = firstDay.getDay()

  const daysInMonth = lastDay.getDate()

  const priceMap = useMemo(() => {
    const map = new Map<string, CalendarEntry>()
    for (const entry of data) {
      map.set(entry.date, entry)
    }
    return map
  }, [data])

  const minPrice = useMemo(() => {
    const prices = data.map(d => d.price)
    return prices.length > 0 ? Math.min(...prices) : 0
  }, [data])

  const maxPrice = useMemo(() => {
    const prices = data.map(d => d.price)
    return prices.length > 0 ? Math.max(...prices) : 0
  }, [data])

  const getPriceColor = (price: number) => {
    if (minPrice === maxPrice) return 'bg-pulse-500/20 text-pulse-300'
    const ratio = (price - minPrice) / (maxPrice - minPrice)
    if (ratio <= 0.33) return 'bg-emerald-500/20 text-emerald-300'
    if (ratio <= 0.66) return 'bg-amber-500/20 text-amber-300'
    return 'bg-red-500/20 text-red-300'
  }

  const monthName = currentMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Calendar</CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCurrentMonth(new Date(year, month - 1))}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-sm font-medium min-w-[120px] text-center">{monthName}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCurrentMonth(new Date(year, month + 1))}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
            <div key={d} className="py-1">{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: startPad }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
            const entry = priceMap.get(dateStr)
            const isToday = new Date().toISOString().split('T')[0] === dateStr

            return (
              <div
                key={day}
                className={cn(
                  'aspect-square rounded-lg flex flex-col items-center justify-center text-xs relative group cursor-default transition-all duration-200',
                  isToday && 'ring-2 ring-pulse-500 ring-offset-1',
                  entry
                    ? getPriceColor(entry.price)
                    : 'text-muted-foreground hover:bg-muted'
                )}
              >
                <span className="font-medium">{day}</span>
                {entry ? (
                  <span className="text-[10px] font-semibold leading-none mt-0.5">
                    {(entry.price / 1000).toFixed(0)}k
                  </span>
                ) : (
                  <span className="text-[10px] leading-none mt-0.5 opacity-0 group-hover:opacity-100">
                    No data
                  </span>
                )}

                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-slate-800 border border-border text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10 shadow-xl">
                  <div className="font-medium">{formatDate(dateStr)}</div>
                  {entry ? (
                    <>
                      <div className="font-bold">{formatPrice(entry.price, entry.currency)}</div>
                      <div className="text-slate-400">{entry.count} observation{entry.count > 1 ? 's' : ''}</div>
                    </>
                  ) : (
                    <div className="text-slate-400">No verified data</div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}