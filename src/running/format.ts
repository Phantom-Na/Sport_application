import { ROUTES } from '../app/router'
import type { Run } from '../db/types'
import { addDays } from '../lib/dates'
import { NBSP } from '../lib/text'
import { WEEK_XP } from '../workout/progress'
import { paceOf, type RunRecordKind } from './runs'
import type { Week } from './WeekLine'

/** Les 10 m inférieurs : ce qui est fait s'arrondit ainsi partout, et ce qui reste s'en déduit. */
export const floorTen = (meters: number) => Math.floor(meters / 10) * 10
/** 5200 → « 5,2 » */
export const kmNumber = (meters: number) => (floorTen(meters) / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2, useGrouping: false })
/** 5200 → « 5,2 km » */
export const formatKm = (meters: number) => `${kmNumber(meters)}${NBSP}km`

const pad = (n: number) => String(n).padStart(2, '0')

/** 2592 → « 43:12 », 3920 → « 1:05:20 » */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return h > 0 ? `${h}:${pad(m)}:${pad(seconds % 60)}` : `${m}:${pad(seconds % 60)}`
}

/** « 5:24 /km » */
export const formatPace = (run: Pick<Run, 'meters' | 'seconds'>) => `${formatDuration(paceOf(run))}${NBSP}/km`

/** « Aujourd’hui », « Hier », « Mardi 22 déc. », « Lundi 1er déc. », avec l'année si ce n'est pas celle de `today`. */
export function runDay(date: string, today: string): string {
  if (date === today) return 'Aujourd’hui'
  if (date === addDays(today, -1)) return 'Hier'
  const text = new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
  })
  return (text[0].toUpperCase() + text.slice(1)).replace(/\b1(?=\s)/, '1er')
}

export const RECORD_NAMES: Record<RunRecordKind, string> = { '5km': `5${NBSP}km`, '10km': `10${NBSP}km`, distance: 'Plus longue' }
export const formatRecord = (kind: RunRecordKind, value: number) => (kind === 'distance' ? formatKm(value) : formatDuration(value))

/** Une semaine comptée en kilomètres. */
export const kmWeek = (meters: number, goalKm: number): Week => ({ done: formatKm(meters), goal: goalKm, unit: 'km', percent: meters / (goalKm * 10) })

/** Ce qui manque pour le bonus de la semaine ; il dépend de l'objectif en vigueur à chaque sortie. */
export function bonusLine(meters: number, goalKm: number, earned: boolean, { next = 'course', format = formatKm } = {}): string {
  const bonus = `(+${WEEK_XP}${NBSP}XP)`
  if (earned) return `Bonus de la semaine gagné ${bonus}`
  const left = goalKm * 1000 - floorTen(meters)
  return left > 0 ? `Encore ${format(left)} pour le bonus de la semaine ${bonus}` : `Le bonus de la semaine ${bonus} viendra avec ta prochaine ${next}`
}

/** Ce qui manque pour l'objectif de la semaine, dans les sports où l'atteindre n'ajoute rien. */
export const goalLine = (meters: number, goalKm: number) =>
  meters >= goalKm * 1000 ? 'Objectif de la semaine atteint' : `Encore ${formatKm(goalKm * 1000 - floorTen(meters))} pour ton objectif`

/** Le bilan d'une course ; `from` : l'écran où revenir. */
export const runHref = (id: string, from: string) => `#${ROUTES.runDone}?id=${id}&retour=${encodeURIComponent(from)}`
