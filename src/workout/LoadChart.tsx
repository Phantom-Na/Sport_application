import { plural, shortDate } from './format'
import { formatValue, spokenValue, type ExerciseProgress } from './loadProgress'
import { spoken } from '../lib/text'

const W = 320
const H = 180
/** Place minimale des graduations, ancrées au bord gauche : « 1 min 30 s » ou « 142,25 kg » tiennent sans être coupés. */
const MIN_LEFT = 66
/** Largeur d'un caractère des graduations (police de 11 unités), arrondie au-dessus, et écart avant la courbe. */
const CHAR_WIDTH = 6
const LABEL_GAP = 8
const RIGHT = 10
const TOP = 12
const BOTTOM = 26
/** Au-delà, un point par séance ferait un trait épais : seuls le premier et le dernier restent marqués. */
const MAX_DOTS = 40

/** Courbe de la charge, un point par séance, régulièrement espacés (au moins deux séances). */
export function LoadChart({ progress }: { progress: ExerciseProgress }) {
  const { points, mode, start, current } = progress
  const values = points.map((p) => p.value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  // Courbe plate : on élargit l'échelle d'une unité de chaque côté pour la placer au milieu.
  const min = low === high ? low - 1 : low
  const max = low === high ? high + 1 : high
  const levels = low === high ? [low] : [high, low]
  // Une graduation plus longue (« 100 min 30 s ») pousse la courbe à droite au lieu de la chevaucher.
  const LEFT = Math.max(MIN_LEFT, ...levels.map((v) => formatValue(mode, v).length * CHAR_WIDTH + LABEL_GAP))
  const last = points.length - 1
  const x = (i: number) => LEFT + (last === 0 ? 0 : i / last) * (W - LEFT - RIGHT)
  const y = (v: number) => TOP + (1 - (v - min) / (max - min)) * (H - TOP - BOTTOM)
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const now = new Date()
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="load-chart"
      role="img"
      aria-label={spoken(`De ${spokenValue(mode, start)} à ${spokenValue(mode, current)} en ${plural(points.length, 'séance')}`)}
    >
      {levels.map((v) => (
        <g key={v}>
          <line x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} className="grid" />
          <text x={0} y={y(v) + 4} textAnchor="start" className="axis level">
            {formatValue(mode, v)}
          </text>
        </g>
      ))}
      <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinejoin="round" />
      {points.map((p, i) =>
        points.length <= MAX_DOTS || i === 0 || i === last ? <circle key={p.workoutId} cx={x(i)} cy={y(p.value)} r={i === last ? 5 : 3.5} fill="var(--accent)" /> : null,
      )}
      <text x={LEFT} y={H - 6} className="axis">{shortDate(points[0].at, now)}</text>
      <text x={W - RIGHT} y={H - 6} textAnchor="end" className="axis">{shortDate(points[last].at, now)}</text>
    </svg>
  )
}
