import type { WeighIn } from '../db/types'
import { daysBetween } from '../lib/dates'
import type { WeeklyAverage } from './weight'

const W = 320
const H = 160
const PAD = 24

export function WeightChart({ weighIns, averages }: { weighIns: WeighIn[]; averages: WeeklyAverage[] }) {
  if (weighIns.length < 2) return <p className="muted">Ajoute au moins deux pesées pour voir la courbe.</p>
  const first = weighIns[0].date
  const span = Math.max(1, daysBetween(first, weighIns[weighIns.length - 1].date))
  const kgs = weighIns.map((w) => w.kg)
  const min = Math.min(...kgs) - 0.5
  const max = Math.max(...kgs) + 0.5
  const x = (date: string) => PAD + (daysBetween(first, date) / span) * (W - 2 * PAD)
  const y = (kg: number) => H - PAD - ((kg - min) / (max - min)) * (H - 2 * PAD)
  const line = weighIns.map((w) => `${x(w.date).toFixed(1)},${y(w.kg).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="weight-chart" role="img" aria-label="Courbe de poids">
      <text x={4} y={PAD} className="axis">{max.toFixed(1)}</text>
      <text x={4} y={H - PAD + 4} className="axis">{min.toFixed(1)}</text>
      <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth={2} />
      {averages
        .filter((a) => a.weekStart >= first)
        .map((a) => (
          <circle key={a.weekStart} cx={x(a.weekStart)} cy={y(a.avgKg)} r={4} fill="var(--text)" />
        ))}
    </svg>
  )
}
