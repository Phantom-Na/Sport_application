import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { CustomExercise, ProgramSession, Run, Workout } from '../db/types'
import { getRunGoal, listRuns } from '../running/runsRepo'
import { getWeeklyGoal, listSessions } from './programRepo'

export interface ProgramData {
  sessions: ProgramSession[]
  workouts: Workout[]
  goal: number
  customExercises: CustomExercise[]
  runs: Run[]
  /** Objectif de la semaine de course, en kilomètres. */
  runGoal: number
}

/** Programme, séances, courses et objectifs, tenus à jour ; `undefined` pendant le chargement. */
export function useProgramData(): ProgramData | undefined {
  return useLiveQuery(async () => {
    const sessions = await listSessions()
    const workouts = await db.workouts.toArray()
    const goal = await getWeeklyGoal()
    const customExercises = await db.customExercises.toArray()
    const runs = await listRuns()
    const runGoal = await getRunGoal()
    return { sessions, workouts, goal, customExercises, runs, runGoal }
  }, [])
}

/** Nom actuel de chaque exercice perso, pour la Progression. */
export const customNames = (data: Pick<ProgramData, 'customExercises'>): ReadonlyMap<string, string> =>
  new Map(data.customExercises.map((c) => [c.id, c.name]))
