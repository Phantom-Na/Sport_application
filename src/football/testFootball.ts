import type { Football } from '../db/types'

let n = 0
const row = (date: string, minutes: number, extra: Partial<Football>): Football => ({ id: `f${++n}`, date, time: '15:00', minutes, weeklyGoal: 2, ...extra })
const december = (day: number) => `2026-12-${String(day).padStart(2, '0')}`

/** Match du 2026-12-<day> (le 7 et le 21 sont des lundis) : score « nous – eux », ses buts et ses passes. */
export const match = (day: number | string, us: number, them: number, goals = 0, assists = 0, extra: Partial<Football> = {}): Football =>
  row(typeof day === 'string' ? day : december(day), 90, { match: { us, them, goals, assists }, ...extra })
export const training = (day: number | string, extra: Partial<Football> = {}): Football => row(typeof day === 'string' ? day : december(day), 75, extra)
