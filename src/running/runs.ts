import type { Run } from '../db/types'
import { addDays, weekStartKey } from '../lib/dates'
import { RECORD_XP, SESSION_XP, WEEK_XP, climb, type Climb } from '../workout/progress'

/** En dessous, une course est gardée mais ne rapporte pas les 100 XP. */
export const MIN_COUNTED_METERS = 1000
const MAX_METERS = 300_000
/** Allures possibles, en secondes par kilomètre : au-delà, c'est une faute de frappe. */
const FASTEST = 120
const SLOWEST = 1800

export type RunRecordKind = '5km' | '10km' | 'distance'
type Bests = Partial<Record<RunRecordKind, number>>
/** Distances dont on suit le meilleur temps, en secondes. */
const TIMED: [RunRecordKind, number][] = [
  ['5km', 5000],
  ['10km', 10000],
]

type Effort = Pick<Run, 'meters' | 'seconds'>

/** Secondes par kilomètre, arrondies comme à l'affichage. */
export const paceOf = ({ meters, seconds }: Effort): number => Math.round((seconds * 1000) / meters)

/** Départ, heure locale. */
const startOf = (r: Pick<Run, 'date' | 'time'>) => new Date(`${r.date}T${r.time}:00`)

/** Instant de la fin : il range la course parmi les séances. */
export const runEndedAt = (r: Run): string => new Date(startOf(r).getTime() + r.seconds * 1000).toISOString()

/** De la plus ancienne à la plus récente. */
export const runsInOrder = (runs: Run[]): Run[] =>
  [...runs].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id.localeCompare(b.id))

/** Ce qu'une course vaut : sa distance, et son temps moyen sur 5 et 10 km si elle est assez longue. */
function marksOf(r: Run): Bests {
  const marks: Bests = {}
  for (const [kind, meters] of TIMED) if (r.meters >= meters) marks[kind] = Math.round((r.seconds * meters) / r.meters)
  return { ...marks, distance: r.meters }
}

const KINDS: RunRecordKind[] = ['5km', '10km', 'distance']
const beats = (kind: RunRecordKind, value: number, best: number) => (kind === 'distance' ? value > best : value < best)

/** Garde dans `best` le meilleur des deux ; renvoie les records battus (la première marque n'en est pas un). */
function improve(best: Bests, marks: Bests): RunRecord[] {
  return KINDS.flatMap((kind) => {
    const value = marks[kind]
    const previous = best[kind]
    if (value === undefined || (previous !== undefined && !beats(kind, value, previous))) return []
    best[kind] = value
    return previous === undefined ? [] : [{ kind, value, previous }]
  })
}

export function bestOf(runs: Run[]): Bests {
  const best: Bests = {}
  for (const r of runs) improve(best, marksOf(r))
  return best
}

export interface RunRecord {
  kind: RunRecordKind
  value: number
  previous: number
}
export interface RunGain {
  runId: string
  counted: boolean
  weekBonus: boolean
  records: RunRecord[]
  xp: number
}

/** Ce que chaque course rapporte, dans l'ordre des départs. */
export function runGains(runs: Run[]): Map<string, RunGain> {
  const gains = new Map<string, RunGain>()
  const best: Bests = {}
  const countedDays = new Set<string>()
  const weeks = new Map<string, number>()
  const bonusWeeks = new Set<string>()
  for (const r of runsInOrder(runs)) {
    const counted = r.meters >= MIN_COUNTED_METERS && !countedDays.has(r.date)
    if (counted) countedDays.add(r.date)
    const week = weekStartKey(r.date)
    const meters = (weeks.get(week) ?? 0) + r.meters
    weeks.set(week, meters)
    const weekBonus = meters >= r.weeklyGoalKm * 1000 && !bonusWeeks.has(week)
    if (weekBonus) bonusWeeks.add(week)
    const records = improve(best, marksOf(r))
    const xp = (counted ? SESSION_XP : 0) + (weekBonus ? WEEK_XP : 0) + RECORD_XP * records.length
    gains.set(r.id, { runId: r.id, counted, weekBonus, records, xp })
  }
  return gains
}

/** L'expérience et l'échelon de la course, à part de ceux de la musculation. */
export function runProgress(runs: Run[]): Climb & { gains: Map<string, RunGain>; records: number } {
  const gains = runGains(runs)
  const steps = runsInOrder(runs).map((r) => ({ at: runEndedAt(r), xp: gains.get(r.id)!.xp }))
  return { ...climb(steps), gains, records: [...gains.values()].reduce((n, g) => n + g.records.length, 0) }
}

/** Mètres courus dans la semaine (lundi–dimanche) du jour donné. */
export function weekMeters(runs: Run[], dateKey: string): number {
  const week = weekStartKey(dateKey)
  return runs.reduce((sum, r) => (weekStartKey(r.date) === week ? sum + r.meters : sum), 0)
}

/** Les `count` dernières semaines jusqu'à celle de `today`, de la plus ancienne à la plus récente. */
export function lastWeeks(runs: Run[], today: string, count = 8): { monday: string; meters: number }[] {
  const current = weekStartKey(today)
  return Array.from({ length: count }, (_, i) => {
    const monday = addDays(current, 7 * (i - count + 1))
    return { monday, meters: weekMeters(runs, monday) }
  })
}

/** Le bonus de la semaine du jour donné a-t-il été gagné ? */
export function weekBonus(runs: Run[], dateKey: string): boolean {
  const week = weekStartKey(dateKey)
  const gains = runGains(runs)
  return runs.some((r) => weekStartKey(r.date) === week && gains.get(r.id)?.weekBonus)
}

/** Pourquoi une course ne peut pas être enregistrée, ou `null`. */
export function runProblem(r: Effort & Pick<Run, 'date' | 'time'>, now: Date): string | null {
  if (r.meters > MAX_METERS) return 'La distance est limitée à 300 km.'
  const pace = (r.seconds * 1000) / r.meters
  if (pace < FASTEST || pace > SLOWEST) return 'Cette allure semble impossible. Vérifie la distance et la durée.'
  if (startOf(r) > now) return 'Le départ est dans le futur.'
  return null
}
