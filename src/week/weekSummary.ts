import { listMealsWithEntries, entriesTotals } from '../journal/journalRepo'
import { addDays } from '../lib/dates'
import type { NutrientTotals } from '../nutrition/nutrients'

export interface DaySummary {
  date: string
  kcal: number
  protein: number
  logged: boolean
}

/** Les 7 jours qui finissent à endDate, du plus ancien au plus récent. Un jour absent de totals est « non noté ». */
export function buildWeek(endDate: string, totals: Map<string, NutrientTotals>): DaySummary[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(endDate, i - 6)
    const t = totals.get(date)
    return t ? { date, kcal: t.kcal, protein: t.protein, logged: true } : { date, kcal: 0, protein: 0, logged: false }
  })
}

export async function loadWeek(endDate: string): Promise<DaySummary[]> {
  const totals = new Map<string, NutrientTotals>()
  for (let i = -6; i <= 0; i++) {
    const date = addDays(endDate, i)
    const entries = (await listMealsWithEntries(date)).flatMap((m) => m.entries)
    if (entries.length > 0) totals.set(date, entriesTotals(entries))
  }
  return buildWeek(endDate, totals)
}
