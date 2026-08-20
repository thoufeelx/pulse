interface PriceDisplayProps {
  price: number | null
  currency?: string
  previousPrice?: number | null
  label?: string
  size?: 'sm' | 'md' | 'lg'
  showChange?: boolean
  className?: string
}

const fmt = (price: number, currency: string) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price)

export function PriceDisplay({
  price,
  currency = 'INR',
  previousPrice,
  label,
  size = 'md',
  showChange = true,
  className,
}: PriceDisplayProps) {
  const sizeCls = size === 'lg' ? '22px' : size === 'sm' ? '15px' : '19px'

  if (price === null) {
    return (
      <div className={className}>
        {label && (
          <div style={{ fontSize: '11px', letterSpacing: '.05em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', marginBottom: 5 }}>
            {label}
          </div>
        )}
        <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.4)' }}>No data</div>
      </div>
    )
  }

  const change = previousPrice !== null && previousPrice !== undefined
    ? price - previousPrice
    : null

  return (
    <div className={className}>
      {label && (
        <div style={{ fontSize: '11px', letterSpacing: '.05em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', marginBottom: 5 }}>
          {label}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontFamily: 'var(--font-poppins), Poppins, sans-serif', fontWeight: 600, fontSize: sizeCls, letterSpacing: '-0.5px', color: '#fff' }}>
          {fmt(price, currency)}
        </span>
        {showChange && change !== null && change !== 0 && (
          <span style={{ fontSize: '13px', fontWeight: 500, color: change > 0 ? '#ff5a5a' : '#4ade80' }}>
            {change > 0 ? '+' : ''}{fmt(change, currency)}
          </span>
        )}
      </div>
    </div>
  )
}