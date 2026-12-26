import type { DuelDay } from '../db/types'
import { addDays, daysBetween } from '../lib/dates'
import { DUEL_START } from './duel'

/** Une journée tenue des deux côtés, sans pause avant elle. */
export const heldDay = (date: string): DuelDay => ({ date, sets: [daysBetween(DUEL_START, date) + 1], videoSent: true, videoReceived: true })
/** Tous les jours tenus, du départ à `last`. */
export const heldDays = (last: string): DuelDay[] =>
  Array.from({ length: daysBetween(DUEL_START, last) + 1 }, (_, i) => heldDay(addDays(DUEL_START, i)))
