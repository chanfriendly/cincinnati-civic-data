/**
 * The site's colors for charts and maps, which set them inline, and the
 * two-bar comparison on the stroke page. Everything else is styled by class
 * in src/v2.css, which holds the same colors as CSS variables.
 */
import React from 'react'

// ── Color tokens (mirrors tailwind.config.ts for inline use) ─────────────────
export const C = {
  ink:         '#1a1410',
  muted:       '#6b5f55',
  rule:        '#e4ddd2',
  river:       '#2f5d62',
  riverDeep:   '#1f3f43',
  riverLight:  '#e6efef',
  brick:       '#b34728',
  brickLight:  '#f5e8e1',
  hill:        '#5a7a3e',
  hillLight:   '#ecefdf',
  paper:       '#fbf8f3',
  limestone:   '#f6f1ea',
  ochre:       '#c8861a',
  brickBorder: '#e6c5b2',  // warm tint for borders next to brick
} as const

// ── CompareBar — two stacked horizontal bars (neighborhood vs city) ───────────
type BarTone = 'neutral' | 'positive' | 'negative'
interface CompareBarProps {
  label: string
  value: number
  cityValue: number
  max?: number
  format?: (x: number) => string
  tone?: BarTone
  unit?: string
  baselineLabel?: string  // caption before the thin bar's value; e.g. "was" for then-vs-now
}

export const CompareBar: React.FC<CompareBarProps> = ({
  label, value, cityValue, max, format = (x) => x.toLocaleString(), tone = 'neutral', unit = '',
  baselineLabel = 'city',
}) => {
  const m = max ?? Math.max(value, cityValue) * 1.15
  const barColor = tone === 'negative' ? C.brick : tone === 'positive' ? C.hill : C.river

  return (
    <div className="grid py-2" style={{ gridTemplateColumns: '1fr auto', gap: '0 12px' }}>
      <div className="text-[15px] col-span-2 mb-1.5" style={{ color: C.ink }}>{label}</div>
      <div className="space-y-1.5">
        {/* Neighborhood bar */}
        <div className="flex items-center gap-2">
          <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: C.rule }}>
            <div className="h-full rounded-full" style={{ width: `${(value / m) * 100}%`, background: barColor }} />
          </div>
        </div>
        {/* City comparison bar */}
        <div className="flex items-center gap-2">
          <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: C.rule }}>
            <div className="h-full rounded-full" style={{ width: `${(cityValue / m) * 100}%`, background: C.muted, opacity: 0.45 }} />
          </div>
        </div>
      </div>
      <div className="text-right self-center">
        <div className="serif tnum font-medium leading-none" style={{ fontSize: 18, color: barColor }}>
          {format(value)}{unit}
        </div>
        <div className="tnum mt-1" style={{ fontSize: 13, color: C.muted }}>
          {baselineLabel} {format(cityValue)}{unit}
        </div>
      </div>
    </div>
  )
}
