import type { Run } from '../db/types'

let n = 0
/** Course du 2026-12-<day> (le 7 et le 21 sont des lundis) : kilomètres, durée en secondes. */
export const run = (day: number, km: number, seconds: number, extra: Partial<Run> = {}): Run => ({
  id: `r${++n}`,
  date: `2026-12-${String(day).padStart(2, '0')}`,
  time: '17:10',
  meters: Math.round(km * 1000),
  seconds,
  weeklyGoalKm: 100,
  ...extra,
})
