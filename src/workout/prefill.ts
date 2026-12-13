import type { LogMode, Workout, WorkoutExercise, WorkoutSet } from '../db/types'
import { finishedInOrder } from './progress'

export type SetValues = Omit<WorkoutSet, 'at'>

/** Valeurs de départ d'un exercice jamais fait. */
export const START: Record<LogMode, SetValues> = {
  poids: { weight: 20, reps: 10 },
  reps: { reps: 10 },
  duree: { seconds: 30 },
}

/** Ne garde que les champs du mode, complétés par les valeurs de départ. */
export function valuesFor(mode: LogMode, set: Partial<WorkoutSet>): SetValues {
  const s = START[mode]
  if (mode === 'poids') return { weight: set.weight ?? s.weight, reps: set.reps ?? s.reps }
  if (mode === 'reps') return { reps: set.reps ?? s.reps }
  return { seconds: set.seconds ?? s.seconds }
}

/** Séries de la dernière séance finie où cet exercice a été fait dans ce mode. */
export function lastTimeSets(exerciseId: string, mode: LogMode, workouts: Workout[]): WorkoutSet[] | undefined {
  const finished = finishedInOrder(workouts)
  for (let i = finished.length - 1; i >= 0; i--) {
    const sets = finished[i].exercises.filter((e) => e.exerciseId === exerciseId && e.mode === mode).flatMap((e) => e.sets)
    if (sets.length > 0) return sets
  }
  return undefined
}

/** Valeurs proposées pour la série `setIndex` (spec 6.3). */
export function prefill(ex: WorkoutExercise, setIndex: number, lastTime: WorkoutSet[] | undefined): SetValues {
  const previous = setIndex > 0 ? ex.sets[setIndex - 1] : undefined
  if (previous) return valuesFor(ex.mode, previous)
  const first = lastTime?.[0]
  return first ? valuesFor(ex.mode, first) : { ...START[ex.mode] }
}

/** Échauffements de la dernière séance finie où cet exercice, dans ce mode, en avait. */
export function lastTimeWarmUps(exerciseId: string, mode: LogMode, workouts: Workout[]): WorkoutSet[] | undefined {
  const finished = finishedInOrder(workouts)
  for (let i = finished.length - 1; i >= 0; i--) {
    const sets = finished[i].exercises.filter((e) => e.exerciseId === exerciseId && e.mode === mode).flatMap((e) => e.warmUpSets ?? [])
    if (sets.length > 0) return sets
  }
  return undefined
}

/** Valeurs proposées pour le prochain échauffement de `ex`, et d'où elles viennent. */
export function warmUpPrefill(ex: WorkoutExercise, lastWarmUps: WorkoutSet[] | undefined, lastTime: WorkoutSet[] | undefined): { values: SetValues; hint: string } {
  const done = ex.warmUpSets ?? []
  const previous = done[done.length - 1]
  if (previous) return { values: valuesFor(ex.mode, previous), hint: `comme l’échauffement ${done.length}` }
  const first = lastWarmUps?.[0]
  if (first) return { values: valuesFor(ex.mode, first), hint: 'comme la dernière fois' }
  const work = prefill({ ...ex, sets: [] }, 0, lastTime)
  const values: SetValues =
    ex.mode === 'poids'
      ? { weight: Math.floor((work.weight ?? 0) / 2 / 2.5) * 2.5, reps: work.reps }
      : ex.mode === 'reps'
        ? { reps: Math.max(1, Math.ceil((work.reps ?? 1) / 2)) }
        : work
  return { values, hint: 'la moitié de ta série 1' }
}
