import { ROUTES, navigate } from '../app/router'
import type { ProgramSession } from '../db/types'
import { startWorkout } from './workoutRepo'

/** Commence une séance du programme et ouvre l'écran de séance. */
export async function startSession(session: ProgramSession): Promise<void> {
  try {
    await startWorkout(session, new Date())
  } catch {
    // Une séance est déjà en cours (autre onglet) : on la reprend.
  }
  navigate(ROUTES.workout)
}
