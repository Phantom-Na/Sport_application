import type { ProgramSession, Workout } from '../db/types'
import { daysBetween, toLocalDateKey } from '../lib/dates'
import { finishedInOrder } from './progress'

/** Dimanche d'abord, comme `Date.getDay`. */
export const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

/** Séance qui suit, dans le cycle, le modèle de la dernière séance finie (spec 6.2). */
export function nextSession(sessions: ProgramSession[], workouts: Workout[]): ProgramSession | undefined {
  const ordered = [...sessions].sort((a, b) => a.order - b.order)
  const playable = ordered.filter((s) => s.exercises.length > 0)
  if (playable.length === 0) return undefined
  const last = finishedInOrder(workouts).at(-1)
  const at = last ? ordered.findIndex((s) => s.id === last.templateId) : -1
  if (at === -1) return playable[0]
  for (let i = 1; i <= ordered.length; i++) {
    const s = ordered[(at + i) % ordered.length]
    if (s.exercises.length > 0) return s
  }
  return playable[0]
}

/** « Faite aujourd'hui / hier / lundi » pour une séance finie il y a moins de 7 jours. */
export function lastDoneLabel(sessionId: string, workouts: Workout[], now: Date): { label: string; incomplete: boolean } | undefined {
  const last = finishedInOrder(workouts).filter((w) => w.templateId === sessionId).at(-1)
  if (!last) return undefined
  const done = new Date(last.endedAt)
  const days = daysBetween(toLocalDateKey(done), toLocalDateKey(now))
  if (days < 0 || days > 6) return undefined
  const label = days === 0 ? "Faite aujourd'hui" : days === 1 ? 'Faite hier' : `Faite ${WEEKDAYS[done.getDay()]}`
  return { label, incomplete: last.status === 'incomplete' }
}
