import type { LogMode, Run, Workout, WorkoutExercise, WorkoutSet } from '../db/types'
import { addDays, toLocalDateKey, weekStartKey } from '../lib/dates'
import { runEndedAt, runGains, type RunGain } from '../running/runs'
import { RECORD_XP, SESSION_XP, WEEK_XP } from './xp'

export const PLANETS = ['Cérès', 'Pluton', 'Lune', 'Mercure', 'Mars', 'Vénus', 'Terre', 'Neptune', 'Uranus', 'Saturne', 'Jupiter', 'Soleil'] as const
export type PlanetName = (typeof PLANETS)[number]

/** XP cumulée pour atteindre chaque échelon (même ordre que PLANETS). */
export const RANK_XP: readonly number[] = [0, 400, 1000, 1800, 2800, 4000, 5500, 7500, 10000, 13000, 17000, 22000]

export function rankOf(xp: number): number {
  let rank = 0
  for (let i = 0; i < RANK_XP.length; i++) if (xp >= RANK_XP[i]) rank = i
  return rank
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
export interface Progress {
  totalXp: number
  rank: number
  /** Instant où chaque échelon a été atteint. */
  reachedAt: (string | null)[]
  gains: Map<string, WorkoutGain>
  runGains: Map<string, RunGain>
  sessions: number
  runs: number
  /** Records battus, séances et courses ensemble. */
  records: number
}

/** Séances finies, de la plus ancienne à la plus récente. */
export function finishedInOrder(workouts: Workout[]): (Workout & { endedAt: string })[] {
  return workouts
    .filter((w): w is Workout & { endedAt: string } => w.status !== 'en-cours' && !!w.endedAt)
    .sort((a, b) => a.endedAt.localeCompare(b.endedAt))
}

export const historyKey = (exerciseId: string, mode: LogMode) => `${exerciseId}|${mode}`

/** Ce que chaque séance finie rapporte, dans l'ordre. */
export function workoutGains(workouts: Workout[]): Map<string, WorkoutGain> {
  const history = new Map<string, WorkoutSet[]>()
  const countedDays = new Set<string>()
  const weekCounts = new Map<string, number>()
  const bonusWeeks = new Set<string>()
  const gains = new Map<string, WorkoutGain>()

  for (const w of finishedInOrder(workouts)) {
    const day = dayKey(w.endedAt)
    const counted = w.status === 'terminee' && !countedDays.has(day)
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
    gains.set(w.id, { workoutId: w.id, counted, weekBonus, records: found, xp })
  }
  return gains
}

/** L'expérience et l'échelon, communs à tous les sports. */
export function computeProgress(workouts: Workout[], runs: Run[]): Progress {
  const finished = finishedInOrder(workouts)
  const gains = workoutGains(workouts)
  const fromRuns = runGains(runs)
  const steps = [
    ...finished.map((w) => ({ at: w.endedAt, xp: gains.get(w.id)!.xp })),
    ...runs.map((r) => ({ at: runEndedAt(r), xp: fromRuns.get(r.id)!.xp })),
  ].sort((a, b) => a.at.localeCompare(b.at))
  const reachedAt: (string | null)[] = RANK_XP.map(() => null)
  let totalXp = 0
  for (const { at, xp } of steps) {
    const before = rankOf(totalXp)
    totalXp += xp
    for (let i = before + 1; i <= rankOf(totalXp); i++) reachedAt[i] = at
  }
  return {
    totalXp,
    rank: rankOf(totalXp),
    reachedAt,
    gains,
    runGains: fromRuns,
    sessions: finished.filter((w) => w.status === 'terminee').length,
    runs: runs.length,
    records: [...gains.values(), ...fromRuns.values()].reduce((n, g) => n + g.records.length, 0),
  }
}

/** Les sept jours de la semaine de `now`, lundi d'abord ; `counted` : une séance y rapporte son XP. */
export function weekDays(workouts: Workout[], now: Date): { key: string; counted: boolean; today: boolean }[] {
  const gains = workoutGains(workouts)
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
  const gains = workoutGains(workouts)
  return finishedInOrder(workouts).some((w) => gains.get(w.id)?.weekBonus && weekKey(w.endedAt) === wk)
}
