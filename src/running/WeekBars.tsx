import { NBSP, spoken } from '../lib/text'
import { shortDate } from '../workout/format'
import { formatKm } from './format'

const W = 320
const H = 150
const BASE = 126
const TOP = 20
const BAR = 24

/** Valeur écrite sur la barre : une décimale suffit, aucune dès 100 km. */
const short = (meters: number) => (meters / 1000).toLocaleString('fr-FR', { maximumFractionDigits: meters < 99_950 ? 1 : 0 })

/** Une barre par semaine, celle en cours plus vive, l'objectif en pointillés. */
export function WeekBars({ weeks, goalKm }: { weeks: { monday: string; meters: number }[]; goalKm: number }) {
  const now = new Date()
  const last = weeks.length - 1
  const band = W / weeks.length
  const max = Math.max(goalKm * 1000, ...weeks.map((w) => w.meters))
  const y = (meters: number) => BASE - (meters / max) * (BASE - TOP)
  const spokenWeeks = weeks.map(({ monday, meters }, i) => `${i === last ? 'cette semaine' : `${i === 0 ? 'Semaine ' : ''}du ${shortDate(`${monday}T12:00:00`, now)}`} : ${formatKm(meters)}`).join(' ; ')
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="week-bars" role="img" aria-label={spoken(`Kilomètres par semaine. ${spokenWeeks}. Objectif : ${goalKm} km.`)}>
        {weeks.map(({ monday, meters }, i) => {
          const x = band * i + (band - BAR) / 2
          const height = BASE - y(meters)
          const r = Math.min(4, height)
          return (
            height > 0 && <path key={monday} className={i === last ? 'now' : undefined} d={`M${x} ${BASE}v${r - height}q0 ${-r} ${r} ${-r}h${BAR - 2 * r}q${r} 0 ${r} ${r}V${BASE}z`} />
          )
        })}
        <line className="base" x1={0} x2={W} y1={BASE} y2={BASE} />
        <line className="goal" x1={0} x2={W} y1={y(goalKm * 1000)} y2={y(goalKm * 1000)} />
        {weeks.map(({ monday, meters }, i) => (
          <g key={monday} className={i === last ? 'now' : undefined} textAnchor="middle">
            <text className="value" x={band * (i + 0.5)} y={y(meters) - 6}>{short(meters)}</text>
            <text x={band * (i + 0.5)} y={H - 6}>{`${Number(monday.slice(8))}/${Number(monday.slice(5, 7))}`}</text>
          </g>
        ))}
      </svg>
      <p className="chart-legend">
        <span>
          <span className="legend-dash" aria-hidden="true" />
          {`Objectif : ${goalKm}${NBSP}km`}
        </span>
        <span>Semaines, par leur lundi</span>
      </p>
    </>
  )
}
