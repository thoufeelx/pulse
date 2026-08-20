'use client'

import { useMemo, useState } from 'react'
import { formatPrice, formatDate } from '@/lib/utils'
import { ChevronLeft, ChevronRight } from 'lucide-react'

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

  const getPriceClass = (price: number) => {
    if (minPrice === maxPrice) return 'cv-cell-red'
    const ratio = (price - minPrice) / (maxPrice - minPrice)
    if (ratio <= 0.33) return 'cv-cell-low'
    if (ratio <= 0.66) return 'cv-cell-mid'
    return 'cv-cell-high'
  }

  const monthName = currentMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  return (
    <div className={className}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="cv-panel">
        <div className="cv-head">
          <div className="cv-title">
            <span className="cv-dot" />
            Calendar
          </div>
          <div className="cv-nav">
            <button className="cv-nav-btn" onClick={() => setCurrentMonth(new Date(year, month - 1))} aria-label="Previous month">
              <ChevronLeft className="cv-xs" />
            </button>
            <span className="cv-month">{monthName}</span>
            <button className="cv-nav-btn" onClick={() => setCurrentMonth(new Date(year, month + 1))} aria-label="Next month">
              <ChevronRight className="cv-xs" />
            </button>
          </div>
        </div>
        <div className="cv-body">
          <div className="cv-weekdays">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="cv-grid">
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
                  className={`cv-day${isToday ? ' cv-today' : ''}${entry ? ` ${getPriceClass(entry.price)}` : ''}`}
                >
                  <span className="cv-day-num">{day}</span>
                  {entry ? (
                    <span className="cv-day-price">{(entry.price / 1000).toFixed(0)}k</span>
                  ) : (
                    <span className="cv-day-none">—</span>
                  )}

                  <div className="cv-tip">
                    <div className="cv-tip-date">{formatDate(dateStr)}</div>
                    {entry ? (
                      <>
                        <div className="cv-tip-price">{formatPrice(entry.price, entry.currency)}</div>
                        <div className="cv-tip-sub">{entry.count} observation{entry.count > 1 ? 's' : ''}</div>
                      </>
                    ) : (
                      <div className="cv-tip-sub">No verified data</div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

const CSS = `
.cv-panel{
  background:rgba(10,10,12,0.62);
  border:1px solid rgba(255,255,255,0.1);
  border-radius:20px;
  backdrop-filter:blur(16px);
  -webkit-backdrop-filter:blur(16px);
  box-shadow:0 18px 50px -20px rgba(0,0,0,0.7);
  overflow:hidden;
}
.cv-head{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  flex-wrap:wrap;
  padding:clamp(14px,1.4vw,20px) clamp(16px,1.6vw,24px);
  border-bottom:1px solid rgba(255,255,255,0.07);
}
.cv-title{
  display:flex;
  align-items:center;
  gap:10px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:600;
  font-size:clamp(13.5px,1vw,16px);
  color:#fff;
}
.cv-dot{
  width:7px;height:7px;border-radius:50%;
  background:#ff3b3b;
  box-shadow:0 0 12px rgba(255,59,59,0.8);
}
.cv-nav{display:flex;align-items:center;gap:8px;}
.cv-nav-btn{
  display:flex;
  align-items:center;
  justify-content:center;
  width:30px;height:30px;
  background:rgba(255,255,255,0.06);
  border:1px solid rgba(255,255,255,0.12);
  border-radius:50%;
  color:rgba(255,255,255,0.6);
  cursor:pointer;
  transition:background .3s, border-color .3s, color .3s;
}
.cv-nav-btn:hover{background:rgba(255,59,59,0.12);border-color:rgba(255,59,59,0.5);color:#fff;}
.cv-month{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(12px,0.9vw,14px);
  font-weight:600;
  color:rgba(255,255,255,0.85);
  min-width:120px;
  text-align:center;
}
.cv-body{padding:clamp(16px,1.8vw,26px);}
.cv-weekdays{
  display:grid;
  grid-template-columns:repeat(7,1fr);
  gap:clamp(4px,0.4vw,6px);
  text-align:center;
  font-size:clamp(10px,0.75vw,11.5px);
  color:rgba(255,255,255,0.4);
  text-transform:uppercase;
  letter-spacing:.04em;
  margin-bottom:clamp(8px,0.8vw,10px);
}
.cv-grid{
  display:grid;
  grid-template-columns:repeat(7,1fr);
  gap:clamp(4px,0.4vw,6px);
}
.cv-day{
  position:relative;
  aspect-ratio:1;
  border-radius:10px;
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  gap:2px;
  font-size:clamp(10.5px,0.8vw,12.5px);
  color:rgba(255,255,255,0.35);
  border:1px solid rgba(255,255,255,0.05);
  cursor:default;
  transition:border-color .2s, background .2s;
}
.cv-day:hover{border-color:rgba(255,255,255,0.18);}
.cv-today{
  border:1px solid rgba(255,59,59,0.7);
  box-shadow:0 0 14px rgba(255,59,59,0.25);
}
.cv-day-num{font-weight:600;line-height:1;}
.cv-day-price{font-size:clamp(8.5px,0.6vw,10px);font-weight:600;line-height:1;}
.cv-day-none{font-size:clamp(8.5px,0.6vw,10px);opacity:.5;line-height:1;}
.cv-cell-red{color:#fff;background:rgba(255,59,59,0.16);border-color:rgba(255,59,59,0.35);}
.cv-cell-low{color:#4ade80;background:rgba(74,222,128,0.1);border-color:rgba(74,222,128,0.25);}
.cv-cell-mid{color:#fbbf24;background:rgba(251,191,36,0.1);border-color:rgba(251,191,36,0.25);}
.cv-cell-high{color:#ff8a8a;background:rgba(255,59,59,0.1);border-color:rgba(255,59,59,0.25);}
.cv-tip{
  position:absolute;
  bottom:calc(100% + 8px);
  left:50%;
  transform:translateX(-50%);
  background:rgba(14,14,16,0.97);
  border:1px solid rgba(255,255,255,0.14);
  border-radius:12px;
  padding:10px 14px;
  text-align:center;
  font-size:clamp(10.5px,0.8vw,12px);
  white-space:nowrap;
  z-index:30;
  opacity:0;
  pointer-events:none;
  transition:opacity .2s;
  box-shadow:0 14px 40px -12px rgba(0,0,0,0.9);
}
.cv-day:hover .cv-tip{opacity:1;}
.cv-tip-date{color:rgba(255,255,255,0.55);}
.cv-tip-price{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  color:#ff5a5a;
  margin-top:2px;
}
.cv-tip-sub{color:rgba(255,255,255,0.4);margin-top:2px;}
.cv-xs{width:14px;height:14px;}
`