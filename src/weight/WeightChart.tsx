import type { WeighIn } from '../db/types'
import { daysBetween } from '../lib/dates'
import type { WeeklyAverage } from './weight'

const W = 320
const H = 180
const LEFT = 52 // place des graduations « 76,4 kg »
const RIGHT = 8
const TOP = 12
const BOTTOM = 28 // place des dates

const fmtKg = (kg: number) => `${kg.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kg`
const fmtDay = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

export function WeightChart({ weighIns, averages }: { weighIns: WeighIn[]; averages: WeeklyAverage[] }) {
  if (weighIns.length < 2) return <p className="muted">Ajoute au moins deux pesées pour voir la courbe.</p>
  const first = weighIns[0]
  const last = weighIns[weighIns.length - 1]
  const span = Math.max(1, daysBetween(first.date, last.date))
  const kgs = weighIns.map((w) => w.kg)
  const lo = Math.min(...kgs)
  const hi = Math.max(...kgs)
  // Une demi-unité de marge pour que la courbe ne colle pas aux bords ; les graduations gardent les vraies valeurs.
  const min = lo - 0.5
  const max = hi + 0.5
  const x = (date: string) => LEFT + (daysBetween(first.date, date) / span) * (W - LEFT - RIGHT)
  const y = (kg: number) => H - BOTTOM - ((kg - min) / (max - min)) * (H - TOP - BOTTOM)
  const line = weighIns.map((w) => `${x(w.date).toFixed(1)},${y(w.kg).toFixed(1)}`).join(' ')
  const label = `Courbe de poids du ${fmtDay(first.date)} au ${fmtDay(last.date)} : de ${fmtKg(first.kg)} à ${fmtKg(last.kg)}`
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="weight-chart" role="img" aria-label={label}>
        <text x={0} y={y(hi)} dominantBaseline="middle" className="axis">
          {fmtKg(hi)}
        </text>
        {/* Graduation basse seulement si elle se lit à part : pas de doublon « 72,3 kg » ni de textes superposés. */}
        {fmtKg(lo) !== fmtKg(hi) && y(lo) - y(hi) >= 12 && (
          <text x={0} y={y(lo)} dominantBaseline="middle" className="axis">
            {fmtKg(lo)}
          </text>
        )}
        <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth={2} />
        {averages
          .filter((a) => a.weekStart >= first.date)
          .map((a) => (
            <circle key={a.weekStart} cx={x(a.weekStart)} cy={y(a.avgKg)} r={4} fill="var(--text)" />
          ))}
        <text x={LEFT} y={H - 8} className="axis">
          {fmtDay(first.date)}
        </text>
        <text x={W - RIGHT} y={H - 8} textAnchor="end" className="axis">
          {fmtDay(last.date)}
        </text>
      </svg>
      <p className="chart-legend" aria-hidden="true">
        <span>
          <span className="legend-line" />
          Chaque pesée
        </span>
        <span>
          <span className="legend-dot" />
          Moyenne de la semaine
        </span>
      </p>
    </>
  )
}
