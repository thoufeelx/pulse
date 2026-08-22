'use client'

export interface PulsePoint {
  ts: number
}

function buildPoints(events: PulsePoint[], width: number, height: number): string {
  const n = events.length
  if (n === 0) return `0,${height / 2} ${width},${height / 2}`
  if (n === 1) return `0,${height / 2} ${width},${height / 2}`

  const mid = height / 2
  const maxSpike = height / 2 - 3
  // Gap since previous event drives amplitude: rapid event bursts spike harder.
  let prev = events[0].ts
  const points: string[] = [`0,${mid}`]
  for (let i = 1; i < n; i++) {
    const gap = Math.max(0, events[i].ts - prev)
    const amplitude = maxSpike * Math.max(0.18, 1 - gap / 8000)
    const dir = i % 2 === 0 ? 1 : -1
    const x = ((i - 1) / (n - 1)) * width
    points.push(`${x.toFixed(1)},${(mid + dir * amplitude).toFixed(1)}`)
    prev = events[i].ts
  }
  points.push(`${width},${mid}`)
  return points.join(' ')
}

export default function PulseLine({ events, height = 34 }: { events: PulsePoint[]; height?: number }) {
  const width = 220
  return (
    <svg width={width} height={height} className="pulse-line" aria-hidden="true">
      <polyline points={buildPoints(events, width, height)} fill="none" stroke="#2ee56b" strokeWidth="1.5" opacity="0.8" />
    </svg>
  )
}
