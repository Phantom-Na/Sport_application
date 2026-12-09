import type { WeighIn } from '../db/types'
import { addDays, daysBetween, weekdayMondayFirst } from '../lib/dates'

export type RhythmKind = 'too_slow' | 'on_track' | 'too_fast'

export const RHYTHM_MESSAGES: Record<RhythmKind, string> = {
  too_slow: 'Prise trop lente : mange 100 à 150 kcal de plus par jour',
  too_fast: 'Prise trop rapide : mange 100 à 150 kcal de moins par jour',
  on_track: 'Rythme dans la cible (+0,25 % à +0,5 % par semaine)',
}

export interface WeeklyAverage {
  weekStart: string
  avgKg: number
}

export function weekStartKey(dateKey: string): string {
  return addDays(dateKey, -weekdayMondayFirst(dateKey))
}

export function weeklyAverages(w: WeighIn[]): WeeklyAverage[] {
  const byWeek = new Map<string, number[]>()
  for (const x of w) {
    const k = weekStartKey(x.date)
    byWeek.set(k, [...(byWeek.get(k) ?? []), x.kg])
  }
  return [...byWeek.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, kgs]) => ({ weekStart, avgKg: Math.round((kgs.reduce((s, k) => s + k, 0) / kgs.length) * 100) / 100 }))
}

/** Indication de rythme sur les 4 dernières moyennes hebdomadaires (au moins 3 nécessaires). */
export function rhythmAdvice(avgs: WeeklyAverage[]): { kind: RhythmKind; pctPerWeek: number } | null {
  const last = avgs.slice(-4)
  if (last.length < 3) return null
  const first = last[0]
  const end = last[last.length - 1]
  const weeks = daysBetween(first.weekStart, end.weekStart) / 7
  if (weeks <= 0) return null
  const pctPerWeek = ((end.avgKg - first.avgKg) / first.avgKg / weeks) * 100
  const kind: RhythmKind = pctPerWeek < 0.25 ? 'too_slow' : pctPerWeek > 0.5 ? 'too_fast' : 'on_track'
  return { kind, pctPerWeek }
}
