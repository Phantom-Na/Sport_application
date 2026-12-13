import type { WorkoutMove } from '../db/types'

/** Durée d'un mouvement : de 15 s à 15 min. */
export const MOVE_MIN = 15
export const MOVE_MAX = 900

/** Pas de 15 s jusqu'à 2 min, puis de 1 min (5 min de vélo en quelques touchers). */
export function stepDuration(seconds: number, dir: 1 | -1): number {
  const step = dir === 1 ? (seconds < 120 ? 15 : 60) : seconds <= 120 ? 15 : 60
  return Math.min(MOVE_MAX, Math.max(MOVE_MIN, seconds + dir * step))
}

/** Durée proposée à l'ajout : 5 min de cardio, 30 s pour un étirement ou le reste. */
export const defaultMoveSeconds = (category: string): number => (category === 'cardio' ? 300 : 30)

/** Premier mouvement ni fait ni passé ; −1 s'il n'y en a plus (ou pas de partie). */
export const pendingIndex = (moves: WorkoutMove[] | undefined): number => (moves ?? []).findIndex((m) => !m.status)

/** Mouvements faits (pas ceux passés). */
export const doneCount = (moves: WorkoutMove[] | undefined): number => (moves ?? []).filter((m) => m.status === 'fait').length
