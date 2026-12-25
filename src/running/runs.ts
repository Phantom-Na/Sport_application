import type { Run } from '../db/types'
import { addDays, weekStartKey } from '../lib/dates'
import { RECORD_XP, SESSION_XP, WEEK_XP, climb, type Climb } from '../workout/progress'
import { improve, recordsOf, type Beaten, type Bests } from './records'

/** En dessous, une course est gardée mais ne rapporte pas les 100 XP. */
export const MIN_COUNTED_METERS = 1000
const MAX_METERS = 300_000
/** Allures possibles, en secondes par kilomètre : au-delà, c'est une faute de frappe. */
const FASTEST = 120
const SLOWEST = 1800

export type RunRecordKind = '5km' | '10km' | 'distance'
/** Distances dont on suit le meilleur temps, en secondes. */
const TIMED: [RunRecordKind, number][] = [
  ['5km', 5000],
  ['10km', 10000],
]

/** Ce que toute sortie a, quel que soit le sport. */
export type Outing = Pick<Run, 'id' | 'date' | 'time' | 'feeling'>
export type Effort = Pick<Run, 'meters' | 'seconds'>

/** Secondes par kilomètre, arrondies comme à l'affichage. */
export const paceOf = ({ meters, seconds }: Effort): number => Math.round((seconds * 1000) / meters)

/** Départ, heure locale. */
export const startOf = (r: Pick<Run, 'date' | 'time'>) => new Date(`${r.date}T${r.time}:00`)

/** De la plus ancienne à la plus récente. */
export const runsInOrder = <T extends Outing>(runs: T[]): T[] =>
  [...runs].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id.localeCompare(b.id))

/** Ce que la course et la natation récompensent, chacune à ses distances. */
interface KmSport<T, K extends string> {
  /** En dessous, une sortie est gardée mais ne rapporte pas les 100 XP. */
  minMeters: number
  kinds: readonly K[]
  /** Les sortes de records qui se battent vers le bas : un temps, une allure. */
  lower: readonly K[]
  marksOf: (outing: T) => Bests<K>
}

export interface KmGain<K extends string = string> {
  counted: boolean
  weekBonus: boolean
  records: Beaten<K>[]
  xp: number
}

/** Records, expérience et bonus de la semaine d'un sport qui compte ses kilomètres. */
export function kmXp<T extends Outing & Pick<Run, 'meters' | 'weeklyGoalKm'>, K extends string>({ minMeters, kinds, lower, marksOf }: KmSport<T, K>) {
  /** Ce que chaque sortie rapporte, dans l'ordre des départs. */
  const gains = (outings: T[]): Map<string, KmGain<K>> => {
    const all = new Map<string, KmGain<K>>()
    const best: Bests<K> = {}
    const countedDays = new Set<string>()
    const weeks = new Map<string, number>()
    const bonusWeeks = new Set<string>()
    for (const o of runsInOrder(outings)) {
      const counted = o.meters >= minMeters && !countedDays.has(o.date)
      if (counted) countedDays.add(o.date)
      const week = weekStartKey(o.date)
      const meters = (weeks.get(week) ?? 0) + o.meters
      weeks.set(week, meters)
      const weekBonus = meters >= o.weeklyGoalKm * 1000 && !bonusWeeks.has(week)
      if (weekBonus) bonusWeeks.add(week)
      const records = improve(best, marksOf(o), kinds, lower)
      const xp = (counted ? SESSION_XP : 0) + (weekBonus ? WEEK_XP : 0) + RECORD_XP * records.length
      all.set(o.id, { counted, weekBonus, records, xp })
    }
    return all
  }
  return {
    gains,
    best: (outings: T[]) => recordsOf(outings, kinds, marksOf, lower).best,
    /** L'expérience et l'échelon de ce sport, à part de ceux des autres. */
    progress: (outings: T[]): Climb & { gains: Map<string, KmGain<K>>; records: number } => {
      const all = gains(outings)
      const steps = runsInOrder(outings).map((o) => ({ at: startOf(o).toISOString(), xp: all.get(o.id)!.xp }))
      return { ...climb(steps), gains: all, records: [...all.values()].reduce((n, g) => n + g.records.length, 0) }
    },
    /** Le bonus de la semaine du jour donné a-t-il été gagné ? */
    weekBonus: (outings: T[], dateKey: string): boolean => {
      const week = weekStartKey(dateKey)
      const all = gains(outings)
      return outings.some((o) => weekStartKey(o.date) === week && all.get(o.id)!.weekBonus)
    },
  }
}

/** Ce qu'une course vaut : sa distance, et son temps moyen sur 5 et 10 km si elle est assez longue. */
function marksOf(r: Run): Bests<RunRecordKind> {
  const marks: Bests<RunRecordKind> = {}
  for (const [kind, meters] of TIMED) if (r.meters >= meters) marks[kind] = Math.round((r.seconds * meters) / r.meters)
  return { ...marks, distance: r.meters }
}

export type RunGain = KmGain<RunRecordKind>
export const { gains: runGains, best: bestOf, progress: runProgress, weekBonus } = kmXp<Run, RunRecordKind>({
  minMeters: MIN_COUNTED_METERS,
  kinds: ['5km', '10km', 'distance'],
  lower: ['5km', '10km'],
  marksOf,
})

/** Mètres faits dans la semaine (lundi–dimanche) du jour donné. */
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

/** Pourquoi une course ne peut pas être enregistrée, ou `null`. */
export function runProblem(r: Effort & Pick<Run, 'date' | 'time'>, now: Date): string | null {
  if (r.meters > MAX_METERS) return 'La distance est limitée à 300 km.'
  const pace = (r.seconds * 1000) / r.meters
  if (pace < FASTEST || pace > SLOWEST) return 'Cette allure semble impossible. Vérifie la distance et la durée.'
  if (startOf(r) > now) return 'Le départ est dans le futur.'
  return null
}
