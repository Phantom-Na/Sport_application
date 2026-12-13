import type { Workout } from '../db/types'
import { formatSeconds } from './format'

/** Repos entre deux séries d'un exercice, quand le programme n'en dit rien. */
export const DEFAULT_REST = 90
/** Repos entre deux exercices, quand le programme n'en dit rien. */
export const DEFAULT_REST_BETWEEN = 120
export const REST_STEP = 15
export const REST_MAX = 300

/** 0 → « Aucun », 90 → « 1 min 30 s » */
export const formatRest = (seconds: number) => (seconds === 0 ? 'Aucun' : formatSeconds(seconds))

/** 84 → « 1:24 » */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export interface RestState {
  /** Heure (ms) de la dernière série validée : le repos part de là. */
  startedAt: number
  /** Durée prévue, en secondes. */
  duration: number
  /** `series` : on reste sur l'exercice ; `exercice` : on passe à un autre. */
  kind: 'series' | 'exercice'
  /** Exercice qui vient. */
  nextName: string
  /** Numéro de la série qui vient pour cet exercice. */
  nextSet: number
}

/**
 * Repos en cours, déduit de la séance : il part de la dernière série validée (tous exercices confondus) et dure le repos
 * de cet exercice si l'exercice affiché (`current`) est le même, sinon le repos entre exercices. Rien de stocké : il reste
 * juste après un rechargement et suit « Plus tard », « + Série en plus » et « Rouvrir ».
 */
export function restFor(workout: Workout, current: number): RestState | undefined {
  const next = workout.exercises[current]
  if (!next) return undefined
  let last: { time: number; exerciseId: string; rest?: number } | undefined
  // Un échauffement lance le repos comme une série.
  for (const e of workout.exercises)
    for (const s of [...e.sets, ...(e.warmUpSets ?? [])]) {
      const time = Date.parse(s.at)
      if (!Number.isNaN(time) && (!last || time > last.time)) last = { time, exerciseId: e.exerciseId, rest: e.rest }
    }
  if (!last) return undefined
  const same = last.exerciseId === next.exerciseId
  const duration = same ? (last.rest ?? DEFAULT_REST) : (workout.restBetween ?? DEFAULT_REST_BETWEEN)
  if (duration <= 0) return undefined
  return { startedAt: last.time, duration, kind: same ? 'series' : 'exercice', nextName: next.name, nextSet: next.sets.length + 1 }
}
