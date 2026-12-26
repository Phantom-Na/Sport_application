import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { getRideGoal, listRides } from '../cycling/ridesRepo'
import type { CustomExercise, Football, ProgramSession, Ride, Run, Swim, Workout } from '../db/types'
import type { DuelData } from '../duel/duel'
import { readDuel } from '../duel/duelRepo'
import { getFootballGoal, listFootball } from '../football/footballRepo'
import { getRunGoal, listRuns } from '../running/runsRepo'
import { getSwimGoal, listSwims } from '../swimming/swimsRepo'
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
  swims: Swim[]
  /** Objectif de la semaine de natation, en kilomètres. */
  swimGoal: number
  football: Football[]
  /** Objectif de la semaine de football, en jours joués. */
  footballGoal: number
  duel: DuelData
}

/** Programme, séances, courses, sorties à vélo, natation, football, objectifs et défi, tenus à jour ; `undefined` pendant le chargement. */
export function useProgramData(): ProgramData | undefined {
  return useLiveQuery(async () => {
    // Toutes les lectures à la fois : l'une après l'autre, chaque sport ajouté retarderait toutes les pages.
    const [sessions, workouts, goal, customExercises, runs, runGoal, rides, rideGoal, swims, swimGoal, football, footballGoal, duel] = await Promise.all([
      listSessions(),
      db.workouts.toArray(),
      getWeeklyGoal(),
      db.customExercises.toArray(),
      listRuns(),
      getRunGoal(),
      listRides(),
      getRideGoal(),
      listSwims(),
      getSwimGoal(),
      listFootball(),
      getFootballGoal(),
      readDuel(),
    ])
    return { sessions, workouts, goal, customExercises, runs, runGoal, rides, rideGoal, swims, swimGoal, football, footballGoal, duel }
  }, [])
}

/** Nom actuel de chaque exercice perso, pour la Progression. */
export const customNames = (data: Pick<ProgramData, 'customExercises'>): ReadonlyMap<string, string> =>
  new Map(data.customExercises.map((c) => [c.id, c.name]))
