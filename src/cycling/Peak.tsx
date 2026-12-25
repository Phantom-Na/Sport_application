import { spoken } from '../lib/text'
import { formatClimb } from './format'
import type { Stages } from '../workout/stages'
import { SUMMITS, allReached, currentSummit } from './rides'

const HIGHEST = SUMMITS[SUMMITS.length - 1].height
/** Neige à partir de cette altitude. */
const SNOW = 2500

/** Une montagne d'autant plus haute que le sommet l'est, enneigée au-dessus de 2 500 m. */
export function PeakIcon({ summit, size, dim = false }: { summit: number; size: number; dim?: boolean }) {
  const { name, height } = SUMMITS[summit]
  const h = 12 + (height / HIGHEST) * 34
  const top = 50 - h
  const snow = h * 0.32
  const side = (26 * snow) / h
  return (
    <svg className={dim ? 'peak dim' : 'peak'} data-summit={name} width={size} height={size} viewBox="0 0 58 54" aria-hidden="true">
      <path d={`M3 50L29 ${top}L55 50Z`} fill="var(--bar)" />
      <path d={`M29 ${top}L55 50H35Z`} opacity=".25" />
      {height > SNOW && (
        <path d={`M29 ${top}L${29 + side} ${top + snow}L33 ${top + snow * 0.7}L29 ${top + snow}L25 ${top + snow * 0.7}L${29 - side} ${top + snow}Z`} fill="#fff" />
      )}
    </svg>
  )
}

/** L'arête, du pied (en bas à gauche) au sommet, dans le dessin de la montée. */
const RIDGE = [[14, 150], [52, 128], [84, 112], [108, 86], [140, 72], [164, 40], [182, 24]]
const FOOT = RIDGE[0][1]
const TOP = RIDGE[RIDGE.length - 1][1]
const line = (points: number[][]) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`

/** Le chemin parcouru le long de l'arête jusqu'à cette part de l'altitude (0 à 1). */
function pathTo(share: number): number[][] {
  const y = FOOT - share * (FOOT - TOP)
  const next = RIDGE.findIndex((p) => p[1] <= y)
  if (next <= 0) return [RIDGE[0]]
  const [a, b] = [RIDGE[next - 1], RIDGE[next]]
  return [...RIDGE.slice(0, next), [a[0] + ((b[0] - a[0]) * (a[1] - y)) / (a[1] - b[1]), y]]
}

/** Le sommet en cours : le point monte le long de l'arête, à l'altitude atteinte. */
export function ClimbCard({ climb }: { climb: Stages }) {
  const done = allReached(climb)
  const index = currentSummit(climb)
  const { name, height } = SUMMITS[index]
  const here = done ? height : climb.here
  const path = pathTo(here / height)
  const [x, y] = path[path.length - 1]
  // Tout en bas, l'altitude s'écrit au-dessus du point : à sa gauche, elle sortirait du dessin.
  const label = x < 80 ? { x: 4, y: y - 28 } : { x: x - 14, y: y - 8, textAnchor: 'end' as const }
  return (
    <section className="card" aria-label="Ta montée">
      <p className="climb-top">
        <span>
          <span className="muted small">{done ? 'Le toit du monde' : `Tu gravis · ${index + 1} sur ${SUMMITS.length}`}</span>
          <strong>{name}</strong>
        </span>
        <span className="climb-left">{done ? `Les ${SUMMITS.length} sommets sont gravis` : `Encore ${formatClimb(height - here)}`}</span>
      </p>
      <svg className="climb" viewBox="0 0 326 158" role="img" aria-label={spoken(`${formatClimb(here)} grimpés sur ${formatClimb(height)}`)}>
        <path d="M150 150L236 62L262 84L284 70L326 118V150Z" fill="var(--surface-2)" />
        <path d={`${line(RIDGE)}L206 58L226 74L250 108L280 124L306 150Z`} fill="var(--soft)" />
        {height > SNOW && <path d="M182 24L206 58L196 54L186 64L176 50L168 56L172 40L164 40Z" fill="#fff" opacity=".9" />}
        <path className="ground" d="M4 150H322" stroke="var(--border-strong)" strokeWidth="2" />
        <path className="ahead" d={line(RIDGE)} />
        <path className="behind" d={line(path)} />
        <path d="M182 24V6l16 6-16 6" fill="var(--bar)" stroke="var(--bar)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x} cy={y} r="8" fill="var(--accent-text)" stroke="var(--surface)" strokeWidth="3" />
        {!done && <text className="here" {...label}>{formatClimb(here)}</text>}
        <text x="206" y="18">{formatClimb(height)}</text>
      </svg>
    </section>
  )
}
