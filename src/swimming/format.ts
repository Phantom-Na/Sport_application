import { ROUTES } from '../app/router'
import { NBSP } from '../lib/text'
import { formatDuration, formatKm, kmNumber } from '../running/format'
import type { Effort } from '../running/runs'
import { fmt } from '../workout/format'
import type { Stages } from '../workout/stages'
import { CROSSINGS, currentCrossing, paceOf100, type SwimRecordKind } from './swims'

/** « 1 800 m » */
export const formatLength = (meters: number) => `${fmt(meters)}${NBSP}m`
/** « 700 m », « 5,5 km » : ce qui reste à nager. */
export const formatLeft = (meters: number) => (meters < 1000 ? formatLength(meters) : formatKm(meters))

const pace = (secondsPer100: number) => `${formatDuration(secondsPer100)}${NBSP}/100${NBSP}m`
/** « 2:08 /100 m » */
export const formatPace100 = (swim: Effort) => pace(paceOf100(swim))

export const SWIM_RECORD_NAMES: Record<SwimRecordKind, string> = { distance: 'Plus longue', pace: 'Plus rapide' }
export const formatSwimRecord = (kind: SwimRecordKind, value: number) => (kind === 'distance' ? formatLength(value) : pace(value))

/** La traversée en cours, prête à écrire : le fait est arrondi aux 10 m inférieurs et le reste s'en déduit. */
export function progressOf(s: Stages) {
  const index = currentCrossing(s)
  const { meters } = CROSSINGS[index]
  const finished = s.reached === CROSSINGS.length
  const done = finished ? meters : Math.floor(s.here / 10) * 10
  return { index, finished, share: done / meters, done: formatKm(done), doneNumber: kmNumber(done), left: formatLeft(meters - done) }
}

/** « Gibraltar · 8,9 / 14,4 km » */
export function crossingLine(s: Stages): string {
  const { index, finished, doneNumber } = progressOf(s)
  if (finished) return `Les ${CROSSINGS.length} traversées sont faites`
  return `${CROSSINGS[index].name} · ${doneNumber}${NBSP}/${NBSP}${formatKm(CROSSINGS[index].meters)}`
}

/** Le bilan d'une séance ; `from` : l'écran où revenir. */
export const swimHref = (id: string, from: string) => `#${ROUTES.swimDone}?id=${id}&retour=${encodeURIComponent(from)}`
