import type { LogMode, Workout, WorkoutSet } from '../db/types'
import { formatSeconds, plural } from './format'
import { bestSet, finishedInOrder, historyKey } from './progress'
import { NBSP } from '../lib/text'

/** Une séance finie pour un exercice : sa charge (poids, répétitions ou durée max) et ses séries. */
export interface LoadPoint {
  workoutId: string
  at: string
  value: number
  sets: WorkoutSet[]
}

/** Progression d'un exercice dans un mode, de la première à la dernière séance finie. */
export interface ExerciseProgress {
  exerciseId: string
  mode: LogMode
  name: string
  /** Du plus ancien au plus récent. */
  points: LoadPoint[]
  start: number
  current: number
  delta: number
  best: WorkoutSet
  lastAt: string
}

/** Charge d'une séance : poids max, répétitions max ou durée max. */
export function sessionValue(mode: LogMode, sets: WorkoutSet[]): number {
  const pick = (s: WorkoutSet) => (mode === 'poids' ? s.weight : mode === 'reps' ? s.reps : s.seconds) ?? 0
  return sets.reduce((max, s) => Math.max(max, pick(s)), 0)
}

/** Une ligne par exercice + mode déjà fait dans une séance finie, du plus récemment fait au plus ancien. */
/** `currentNames` : nom actuel des exercices perso (sinon, le nom de la dernière séance). */
export function exerciseProgressList(workouts: Workout[], currentNames?: ReadonlyMap<string, string>): ExerciseProgress[] {
  const byKey = new Map<string, { exerciseId: string; mode: LogMode; name: string; points: LoadPoint[] }>()
  for (const workout of finishedInOrder(workouts)) {
    const inWorkout = new Map<string, { exerciseId: string; mode: LogMode; name: string; sets: WorkoutSet[] }>()
    for (const ex of workout.exercises) {
      if (ex.sets.length === 0) continue
      const key = historyKey(ex.exerciseId, ex.mode)
      const seen = inWorkout.get(key)
      if (seen) seen.sets.push(...ex.sets)
      else inWorkout.set(key, { exerciseId: ex.exerciseId, mode: ex.mode, name: ex.name, sets: [...ex.sets] })
    }
    for (const [key, ex] of inWorkout) {
      const point = { workoutId: workout.id, at: workout.endedAt, value: sessionValue(ex.mode, ex.sets), sets: ex.sets }
      const entry = byKey.get(key)
      if (entry) {
        entry.points.push(point)
        entry.name = ex.name
      } else byKey.set(key, { exerciseId: ex.exerciseId, mode: ex.mode, name: ex.name, points: [point] })
    }
  }
  return [...byKey.values()]
    .map((e) => {
      const start = e.points[0].value
      const current = e.points[e.points.length - 1].value
      return {
        ...e,
        name: currentNames?.get(e.exerciseId) ?? e.name,
        start,
        current,
        delta: current - start,
        best: bestSet(e.mode, e.points.flatMap((p) => p.sets)) as WorkoutSet,
        lastAt: e.points[e.points.length - 1].at,
      }
    })
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt))
}

const MODE_ORDER: LogMode[] = ['poids', 'reps', 'duree']

/** Le plus grand gain en kg, sinon en répétitions, sinon en durée ; à égalité le plus récent (liste déjà triée). */
export function bestGain(list: ExerciseProgress[]): ExerciseProgress | undefined {
  for (const mode of MODE_ORDER) {
    let best: ExerciseProgress | undefined
    for (const p of list) if (p.mode === mode && p.delta > 0 && (!best || p.delta > best.delta)) best = p
    if (best) return best
  }
  return undefined
}

const num = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2, useGrouping: false })

/** « 22,5 kg », « 9 rép. », « 1 min 30 s » */
export function formatValue(mode: LogMode, value: number): string {
  if (mode === 'poids') return `${num(value)}${NBSP}kg`
  if (mode === 'reps') return `${value}${NBSP}rép.`
  return formatSeconds(value)
}

/** « +10 kg », « −2,5 kg », « Stable » */
export function formatDelta(mode: LogMode, delta: number): string {
  if (delta === 0) return 'Stable'
  return `${delta > 0 ? '+' : '−'}${formatValue(mode, Math.abs(delta))}`
}

/** « +100 % », « −11 % » ; rien si le départ vaut 0 ou si l'écart s'arrondit à 0 %. */
export function formatPercent(start: number, delta: number): string | undefined {
  if (start === 0) return undefined
  // Arrondi de la valeur absolue : +12,5 % et −12,5 % donnent tous deux 13 %.
  const pct = Math.round(Math.abs((delta / start) * 100))
  if (pct === 0) return undefined
  return `${delta > 0 ? '+' : '−'}${pct} %`
}

/** « 1 minute 30 secondes » : la durée telle que VoiceOver doit la lire. */
function spokenSeconds(total: number): string {
  const m = Math.floor(total / 60)
  const s = total % 60
  if (m === 0) return plural(s, 'seconde')
  return s ? `${plural(m, 'minute')} ${plural(s, 'seconde')}` : plural(m, 'minute')
}

/** Texte seulement lu par VoiceOver : il ne passe jamais à la ligne, les espaces insécables de l'affichage n'y servent pas. */
export const spoken = (text: string) => text.replace(/\u00a0/g, ' ')

/** Valeur lue par VoiceOver, sans abréviation : « 9 répétitions », « 1 minute 30 secondes », « 22,5 kg ». */
export function spokenValue(mode: LogMode, value: number): string {
  if (mode === 'reps') return spoken(plural(value, 'répétition'))
  if (mode === 'duree') return spoken(spokenSeconds(value))
  return spoken(formatValue(mode, value))
}

/** Écart lu par VoiceOver : « +5 répétitions », « stable ». */
export function spokenDelta(mode: LogMode, delta: number): string {
  if (delta === 0) return 'stable'
  return `${delta > 0 ? '+' : '−'}${spokenValue(mode, Math.abs(delta))}`
}
