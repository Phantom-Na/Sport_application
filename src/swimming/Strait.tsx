import { spoken } from '../lib/text'
import { formatKm } from '../running/format'
import { StageCard } from '../workout/StageCard'
import type { Stages } from '../workout/stages'
import { progressOf } from './format'
import { CROSSINGS } from './swims'

const LONGEST = CROSSINGS[CROSSINGS.length - 1].meters

/** Deux rives vues du ciel, d'autant plus écartées que la traversée est longue. */
export function StraitIcon({ crossing, size, dim = false }: { crossing: number; size: number; dim?: boolean }) {
  const { name, meters } = CROSSINGS[crossing]
  const width = 14 + (meters / LONGEST) * 28
  const left = 29 - width / 2
  const right = 29 + width / 2
  return (
    <svg className={dim ? 'strait dim' : 'strait'} data-crossing={name} width={size} height={size} viewBox="0 0 58 58" aria-hidden="true">
      <rect x="1" y="9" width="56" height="40" rx="10" fill="var(--bar)" />
      <path d={`M1 19a10 10 0 0 1 10-10H${left - 2}q5 9 1 17t0 23H11A10 10 0 0 1 1 39Z`} fill="var(--land)" />
      <path d={`M57 19a10 10 0 0 0-10-10H${right + 3}q-6 10-2 19t-1 21H47A10 10 0 0 0 57 39Z`} fill="var(--land)" />
      <path d={`M${left + 2} 30H${right - 1}`} stroke="#fff" strokeWidth="2.6" strokeDasharray=".1 4.6" strokeLinecap="round" />
    </svg>
  )
}

/** Les deux rives, dans le dessin de la traversée, et la surface de l'eau. */
const START = 44
const END = 282
const WATER = 74
const wave = (y: number) => <path key={y} d={`M0 ${y}q14 -7 28 0${'t28 0'.repeat(11)}V132H0Z`} fill="var(--bar)" opacity=".16" />

/** La traversée en cours : le point avance d'une rive à l'autre. */
export function CrossingCard({ stages }: { stages: Stages }) {
  const { index, finished, share, done, left } = progressOf(stages)
  const { name, meters, from, to } = CROSSINGS[index]
  const x = START + (END - START) * share
  // Près de l'arrivée, la distance s'écrit à gauche du drapeau.
  const label = x > 240 ? { x: END - 6, textAnchor: 'end' as const } : { x, textAnchor: 'middle' as const }
  return (
    <StageCard
      label="Ta traversée"
      top={finished ? 'La plus longue de toutes' : `Tu traverses · ${index + 1} sur ${CROSSINGS.length}`}
      name={name}
      left={finished ? `Les ${CROSSINGS.length} traversées sont faites` : `Encore ${left}`}
    >
      <svg className="climb" viewBox="0 0 326 132" role="img" aria-label={spoken(`${done} nagés sur ${formatKm(meters)}`)}>
        {[WATER - 2, 92, 112].map(wave)}
        <path d="M0 46Q22 40 34 58T48 84Q30 100 34 132H0Z" fill="var(--land)" />
        <path d="M326 34Q300 32 292 52T276 82Q296 100 288 132H326Z" fill="var(--land)" />
        <path className="ahead" d={`M${START} ${WATER}H${END}`} />
        <path className="behind" d={`M${START} ${WATER}H${x}`} />
        <path d={`M${END} ${WATER}V44l17 6-17 6`} fill="var(--bar)" stroke="var(--bar)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x} cy={WATER} r="8" fill="var(--accent-text)" stroke="var(--surface)" strokeWidth="3" />
        {!finished && <text className="here" {...label} y="54">{done}</text>}
        <text x={END - 6} y="32" textAnchor="middle">{formatKm(meters)}</text>
      </svg>
      <p className="shores muted small">
        <span>{from}</span>
        <span>{to}</span>
      </p>
    </StageCard>
  )
}
