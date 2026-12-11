import { dayTotalsOf, listMealsWithEntries } from '../journal/journalRepo'
import { addDays } from '../lib/dates'
import type { NutrientTotals } from '../nutrition/nutrients'
import { listIntakes } from '../supplements/supplementsRepo'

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
    const intakes = await listIntakes(date)
    // Noté : une ligne de repas ou une prise reliée à un aliment (une créatine seule ne compte pas).
    if (entries.length > 0 || intakes.some((i) => i.food)) totals.set(date, dayTotalsOf(entries, intakes))
  }
  return buildWeek(endDate, totals)
}
