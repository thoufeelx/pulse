'use client'

import { useMemo } from 'react'
import { formatPrice } from '@/lib/utils'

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

  const points = chartData.length > 0
    ? chartData.map((d, i) => {
        const x = (i / Math.max(chartData.length - 1, 1)) * 100
        const y = 100 - d.normalized
        return `${x},${y}`
      }).join(' ')
    : ''

  const areaPoints = chartData.length > 0 ? `0,100 ${points} 100,100` : ''

  return (
    <div className={className}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="pc-panel">
        <div className="pc-head">
          <div className="pc-title">
            <span className="pc-dot" />
            Price History
          </div>
          <div className="pc-meta">
            <span className="pc-chip">{chartData.length} obs</span>
            <span className="pc-low">Low {formatPrice(minPrice, currency)}</span>
            <span className="pc-high">High {formatPrice(maxPrice, currency)}</span>
          </div>
        </div>
        <div className="pc-body">
          {chartData.length === 0 ? (
            <div className="pc-empty">No price data yet</div>
          ) : (
            <div className="pc-chart">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pc-svg">
                <defs>
                  <linearGradient id="pcGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#ff3b3b" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#ff3b3b" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <polygon points={areaPoints} fill="url(#pcGradient)" />
                <polyline
                  points={points}
                  fill="none"
                  stroke="#ff3b3b"
                  strokeWidth="0.45"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {chartData.map((d, i) => {
                  const x = (i / Math.max(chartData.length - 1, 1)) * 100
                  const y = 100 - d.normalized
                  return (
                    <circle key={i} cx={x} cy={y} r="0.8" fill="#ff5a5a">
                      <title>{formatPrice(d.price, d.currency)} · {d.date}</title>
                    </circle>
                  )
                })}
              </svg>
              <div className="pc-axis">
                <span>{formatPrice(maxPrice, currency)}</span>
                <span>{formatPrice(minPrice, currency)}</span>
              </div>
            </div>
          )}
          {chartData.length > 0 && (
            <div className="pc-dates">
              <span>{data[0]?.date}</span>
              <span>{data[data.length - 1]?.date}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const CSS = `
.pc-panel{
  background:rgba(10,10,12,0.62);
  border:1px solid rgba(255,255,255,0.1);
  border-radius:20px;
  backdrop-filter:blur(16px);
  -webkit-backdrop-filter:blur(16px);
  box-shadow:0 18px 50px -20px rgba(0,0,0,0.7);
  overflow:hidden;
}
.pc-head{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  flex-wrap:wrap;
  padding:clamp(14px,1.4vw,20px) clamp(16px,1.6vw,24px);
  border-bottom:1px solid rgba(255,255,255,0.07);
}
.pc-title{
  display:flex;
  align-items:center;
  gap:10px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:600;
  font-size:clamp(13.5px,1vw,16px);
  color:#fff;
}
.pc-dot{
  width:7px;height:7px;border-radius:50%;
  background:#ff3b3b;
  box-shadow:0 0 12px rgba(255,59,59,0.8);
}
.pc-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.pc-chip{
  font-size:clamp(10.5px,0.78vw,12px);
  font-weight:600;
  color:rgba(255,255,255,0.7);
  background:rgba(255,255,255,0.06);
  border:1px solid rgba(255,255,255,0.12);
  border-radius:999px;
  padding:4px 10px;
}
.pc-low{font-size:clamp(11px,0.8vw,12.5px);color:#4ade80;}
.pc-high{font-size:clamp(11px,0.8vw,12.5px);color:#ff8a8a;}
.pc-body{padding:clamp(16px,1.8vw,26px);}
.pc-empty{
  height:180px;
  display:flex;
  align-items:center;
  justify-content:center;
  color:rgba(255,255,255,0.4);
  font-size:clamp(12.5px,0.9vw,14px);
}
.pc-chart{position:relative;}
.pc-svg{width:100%;height:180px;display:block;}
.pc-axis{
  position:absolute;
  left:0;top:0;bottom:0;
  display:flex;
  flex-direction:column;
  justify-content:space-between;
  padding:2px 0;
  font-size:clamp(10px,0.75vw,11.5px);
  color:rgba(255,255,255,0.4);
  pointer-events:none;
}
.pc-dates{
  display:flex;
  justify-content:space-between;
  margin-top:10px;
  font-size:clamp(10.5px,0.78vw,12px);
  color:rgba(255,255,255,0.4);
}
`