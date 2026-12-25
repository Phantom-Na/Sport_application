import type { LogMode, Workout, WorkoutExercise, WorkoutSet } from '../db/types'
import { addDays, toLocalDateKey, weekStartKey } from '../lib/dates'

export const PLANETS = ['Cérès', 'Pluton', 'Lune', 'Mercure', 'Mars', 'Vénus', 'Terre', 'Neptune', 'Uranus', 'Saturne', 'Jupiter', 'Soleil'] as const
export type PlanetName = (typeof PLANETS)[number]

/** XP cumulée pour atteindre chacun des 12 échelons d'un sport. */
export const RANK_XP: readonly number[] = [0, 400, 1000, 1800, 2800, 4000, 5500, 7500, 10000, 13000, 17000, 22000]
/** Le football a 15 divisions : des marches plus petites, jusqu'au même sommet. */
export const FOOTBALL_RANK_XP: readonly number[] = [0, 200, 500, 1000, 1700, 2600, 3700, 5000, 6600, 8500, 10700, 13200, 16000, 18900, 22000]

export const SESSION_XP = 100
export const WEEK_XP = 100
export const RECORD_XP = 10

export function rankOf(xp: number, levels = RANK_XP): number {
  let rank = 0
  for (let i = 0; i < levels.length; i++) if (xp >= levels[i]) rank = i
  return rank
}

/** Monte les échelons gain après gain, du plus ancien au plus récent. */
export function climb(steps: { at: string; xp: number }[], levels = RANK_XP): Climb {
  const reachedAt: (string | null)[] = levels.map(() => null)
  let totalXp = 0
  for (const { at, xp } of steps) {
    const before = rankOf(totalXp, levels)
    totalXp += xp
    for (let i = before + 1; i <= rankOf(totalXp, levels); i++) reachedAt[i] = at
  }
  return { totalXp, rank: rankOf(totalXp, levels), reachedAt }
}

/** Lundi (date locale AAAA-MM-JJ) de la semaine contenant l'instant `iso`. */
export function weekKey(iso: string): string {
  return weekStartKey(toLocalDateKey(new Date(iso)))
}

const dayKey = (iso: string) => toLocalDateKey(new Date(iso))

/** Séries dues pour un exercice : celles prévues, ou seulement celles déjà faites quand la machine est indisponible. */
export const owedSets = (e: WorkoutExercise): number => (e.unavailable ? Math.min(e.sets.length, e.plannedSets) : e.plannedSets)

/** Séries prévues déjà faites (les séries en plus ne comptent pas). */
export const doneSets = (w: Workout): number => w.exercises.reduce((n, e) => n + Math.min(e.sets.length, e.plannedSets), 0)

/** `set` bat-il la meilleure série `best` ? (spec 6.5) */
export function isBetter(mode: LogMode, set: WorkoutSet, best: WorkoutSet | undefined): boolean {
  if (!best) return true
  if (mode === 'reps') return (set.reps ?? 0) > (best.reps ?? 0)
  if (mode === 'duree') return (set.seconds ?? 0) > (best.seconds ?? 0)
  const w = set.weight ?? 0
  const bw = best.weight ?? 0
  return w > bw || (w === bw && (set.reps ?? 0) > (best.reps ?? 0))
}

export function bestSet(mode: LogMode, sets: WorkoutSet[]): WorkoutSet | undefined {
  let best: WorkoutSet | undefined
  for (const s of sets) if (isBetter(mode, s, best)) best = s
  return best
}

/** Pastille « Record » de chaque série de la séance en cours ; tout faux sans historique. */
export function recordFlags(mode: LogMode, history: WorkoutSet[], sets: WorkoutSet[]): boolean[] {
  if (history.length === 0) return sets.map(() => false)
  let best = bestSet(mode, history)
  return sets.map((s) => {
    const beats = isBetter(mode, s, best)
    if (beats) best = s
    return beats
  })
}

export interface WorkoutGain {
  workoutId: string
  counted: boolean
  weekBonus: boolean
  records: { exerciseId: string; name: string; set: WorkoutSet }[]
  xp: number
}
/** L'expérience d'un sport et l'échelon qu'elle donne ; `reachedAt` : l'instant où chaque échelon a été atteint. */
export interface Climb {
  totalXp: number
  rank: number
  reachedAt: (string | null)[]
}
export interface Progress extends Climb {
  gains: Map<string, WorkoutGain>
  sessions: number
  records: number
}

/** Séances finies, de la plus ancienne à la plus récente. */
export function finishedInOrder(workouts: Workout[]): (Workout & { endedAt: string })[] {
  return workouts
    .filter((w): w is Workout & { endedAt: string } => w.status !== 'en-cours' && !!w.endedAt)
    .sort((a, b) => a.endedAt.localeCompare(b.endedAt))
}

export const historyKey = (exerciseId: string, mode: LogMode) => `${exerciseId}|${mode}`

export function computeProgress(workouts: Workout[]): Progress {
  const history = new Map<string, WorkoutSet[]>()
  const countedDays = new Set<string>()
  const weekCounts = new Map<string, number>()
  const bonusWeeks = new Set<string>()
  const gains = new Map<string, WorkoutGain>()
  const steps: { at: string; xp: number }[] = []
  let sessions = 0
  let records = 0

  for (const w of finishedInOrder(workouts)) {
    const day = dayKey(w.endedAt)
    const counted = w.status === 'terminee' && !countedDays.has(day)
    if (w.status === 'terminee') sessions += 1
    let weekBonus = false
    if (counted) {
      countedDays.add(day)
      const wk = weekKey(w.endedAt)
      const n = (weekCounts.get(wk) ?? 0) + 1
      weekCounts.set(wk, n)
      if (n >= w.weeklyGoal && !bonusWeeks.has(wk)) {
        bonusWeeks.add(wk)
        weekBonus = true
      }
    }

    // Séries de la séance regroupées par exercice et mode (un exercice peut apparaître deux fois).
    const bySet = new Map<string, { exerciseId: string; name: string; mode: LogMode; sets: WorkoutSet[] }>()
    for (const ex of w.exercises) {
      const key = historyKey(ex.exerciseId, ex.mode)
      const group = bySet.get(key) ?? { exerciseId: ex.exerciseId, name: ex.name, mode: ex.mode, sets: [] }
      group.sets.push(...ex.sets)
      bySet.set(key, group)
    }
    const found: WorkoutGain['records'] = []
    for (const [key, g] of bySet) {
      const past = history.get(key) ?? []
      const best = bestSet(g.mode, g.sets)
      if (best && past.length > 0 && isBetter(g.mode, best, bestSet(g.mode, past))) {
        found.push({ exerciseId: g.exerciseId, name: g.name, set: best })
      }
      if (g.sets.length > 0) history.set(key, [...past, ...g.sets])
    }

    const xp = (counted ? SESSION_XP : 0) + (weekBonus ? WEEK_XP : 0) + RECORD_XP * found.length
    steps.push({ at: w.endedAt, xp })
    records += found.length
    gains.set(w.id, { workoutId: w.id, counted, weekBonus, records: found, xp })
  }

  return { ...climb(steps), gains, sessions, records }
}

/** Les sept jours de la semaine de `now`, lundi d'abord ; `counted` : une séance y rapporte son XP. */
export function weekDays(workouts: Workout[], now: Date): { key: string; counted: boolean; today: boolean }[] {
  const { gains } = computeProgress(workouts)
  const counted = new Set(finishedInOrder(workouts).filter((w) => gains.get(w.id)?.counted).map((w) => dayKey(w.endedAt)))
  const today = toLocalDateKey(now)
  const monday = weekKey(now.toISOString())
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDays(monday, i)
    return { key, counted: counted.has(key), today: key === today }
  })
}

/** Séances comptées dans la semaine (lundi–dimanche locale) de `now` : au plus une par jour. */
export const weekSessions = (workouts: Workout[], now: Date): number => weekDays(workouts, now).filter((d) => d.counted).length

/** Le bonus de la semaine de `now` a-t-il déjà été gagné ? */
export function weekBonusEarned(workouts: Workout[], now: Date): boolean {
  const wk = weekKey(now.toISOString())
  const { gains } = computeProgress(workouts)
  return finishedInOrder(workouts).some((w) => gains.get(w.id)?.weekBonus && weekKey(w.endedAt) === wk)
}
