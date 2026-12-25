import type { Swim } from '../db/types'

let n = 0
/** Séance du 2026-12-<day> (le 7 et le 21 sont des lundis) : mètres nagés, durée en secondes. */
export const swim = (day: number, meters: number, seconds: number, extra: Partial<Swim> = {}): Swim => ({
  id: `n${++n}`,
  date: `2026-12-${String(day).padStart(2, '0')}`,
  time: '12:15',
  meters,
  seconds,
  weeklyGoalKm: 3,
  ...extra,
})
