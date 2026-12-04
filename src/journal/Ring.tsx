import type { CSSProperties } from 'react'
import { fmtInt, percentOf } from './format'

const R = 30
const C = 2 * Math.PI * R

/** Anneau de progression vers une cible, avec le % au centre et la valeur dessous. */
export function Ring({
  label,
  short,
  value,
  target,
  unit = '',
  color,
  main = false,
}: {
  label: string
  short: string
  value: number
  target: number
  unit?: string
  color: string
  main?: boolean
}) {
  const pct = percentOf(value, target)
  const dash = Math.min(1, target > 0 ? value / target : 0) * C
  return (
    <div className={main ? 'ring ring-main' : 'ring'} style={{ '--ring': color } as CSSProperties}>
      <div className="ring-dial">
        <svg viewBox="0 0 76 76" role="img" aria-label={`${label} : ${pct} %`}>
          <circle cx="38" cy="38" r={R} className="ring-track" />
          {dash > 0 && <circle cx="38" cy="38" r={R} className="ring-arc" strokeDasharray={`${dash} ${C}`} transform="rotate(-90 38 38)" />}
        </svg>
        <span className="ring-pct" aria-hidden="true">
          {pct}%
        </span>
      </div>
      <span className="ring-label">{short}</span>
      <span className="ring-value">
        {fmtInt(value)}/{fmtInt(target)}
        {unit}
      </span>
    </div>
  )
}
