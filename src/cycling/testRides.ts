import type { Ride } from '../db/types'

let n = 0
/** Sortie du 2026-12-<day> (le 7 et le 21 sont des lundis) : kilomètres, durée en secondes, mètres grimpés. */
export const ride = (day: number, km: number, seconds: number, climb?: number, extra: Partial<Ride> = {}): Ride => ({
  id: `v${++n}`,
  date: `2026-12-${String(day).padStart(2, '0')}`,
  time: '14:00',
  meters: Math.round(km * 1000),
  seconds,
  ...(climb === undefined ? {} : { climb }),
  weeklyGoalKm: 50,
  ...extra,
})
