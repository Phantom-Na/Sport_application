import type { LogMode, Workout, WorkoutSet, WorkoutStatus } from '../db/types'

/** Heure locale du 2026-12-<day> (le 7 est un lundi). */
export const at = (day: number, hour = 18, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString()

export const kg = (weight: number, reps: number): WorkoutSet => ({ weight, reps, at: '' })

type Ex = [exerciseId: string, sets: WorkoutSet[], mode?: LogMode]

let n = 0
/** Séance finie le 2026-12-<day> ; chaque exercice prévu avec autant de séries que fournies. */
export function w(day: number, status: WorkoutStatus, exos: Ex[] = [['bench', [kg(60, 10)]]], goal = 3, hour = 18, templateId = 'a'): Workout {
  n += 1
  return {
    id: `w${n}`,
    templateId,
    name: 'Séance',
    startedAt: at(day, hour - 1),
    endedAt: status === 'en-cours' ? undefined : at(day, hour),
    status,
    weeklyGoal: goal,
    exercises: exos.map(([exerciseId, sets, mode = 'poids']) => ({ exerciseId, name: exerciseId, mode, plannedSets: sets.length, sets })),
  }
}
