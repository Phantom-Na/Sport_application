import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { getRideGoal, listRides } from '../cycling/ridesRepo'
import type { CustomExercise, ProgramSession, Ride, Run, Workout } from '../db/types'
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
  rides: Ride[]
  /** Objectif de la semaine de vélo, en kilomètres. */
  rideGoal: number
}

/** Programme, séances, courses, sorties à vélo et objectifs, tenus à jour ; `undefined` pendant le chargement. */
export function useProgramData(): ProgramData | undefined {
  return useLiveQuery(async () => {
    const sessions = await listSessions()
    const workouts = await db.workouts.toArray()
    const goal = await getWeeklyGoal()
    const customExercises = await db.customExercises.toArray()
    const runs = await listRuns()
    const runGoal = await getRunGoal()
    const rides = await listRides()
    const rideGoal = await getRideGoal()
    return { sessions, workouts, goal, customExercises, runs, runGoal, rides, rideGoal }
  }, [])
}

/** Nom actuel de chaque exercice perso, pour la Progression. */
export const customNames = (data: Pick<ProgramData, 'customExercises'>): ReadonlyMap<string, string> =>
  new Map(data.customExercises.map((c) => [c.id, c.name]))
