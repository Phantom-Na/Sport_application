import type { Plan } from '../db/types'

let n = 0
/** Entraînement prévu le 2026-12-<day> (le 7 et le 21 sont des lundis). */
export const plan = (day: number | string, sport: Plan['sport'], time = '18:00', extra: Partial<Plan> = {}): Plan => ({
  id: `p${++n}`,
  sport,
  date: typeof day === 'string' ? day : `2026-12-${String(day).padStart(2, '0')}`,
  time,
  minutes: 60,
  ...extra,
})
