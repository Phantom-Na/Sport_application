import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { CustomExercise, ProgramSession, Workout } from '../db/types'
import { getWeeklyGoal, listSessions } from './programRepo'

export interface ProgramData {
  sessions: ProgramSession[]
  workouts: Workout[]
  goal: number
  customExercises: CustomExercise[]
}

/** Programme, séances et objectif, tenus à jour ; `undefined` pendant le chargement. */
export function useProgramData(): ProgramData | undefined {
  return useLiveQuery(async () => {
    const sessions = await listSessions()
    const workouts = await db.workouts.toArray()
    const goal = await getWeeklyGoal()
    const customExercises = await db.customExercises.toArray()
    return { sessions, workouts, goal, customExercises }
  }, [])
}

/** Nom actuel de chaque exercice perso, pour la Progression. */
export const customNames = (data: Pick<ProgramData, 'customExercises'>): ReadonlyMap<string, string> =>
  new Map(data.customExercises.map((c) => [c.id, c.name]))
