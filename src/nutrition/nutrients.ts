import type { Nutrients } from '../db/types'

export interface NutrientTotals {
  kcal: number
  protein: number
  carbs: number
  fat: number
  incomplete: boolean
}

const round2 = (n: number) => Math.round(n * 100) / 100
const scale = (v: number | null, grams: number) => (v === null ? null : round2((v * grams) / 100))

export function scaleNutrients(per100: Nutrients, grams: number): Nutrients {
  return {
    kcal: round2((per100.kcal * grams) / 100),
    protein: scale(per100.protein, grams),
    carbs: scale(per100.carbs, grams),
    fat: scale(per100.fat, grams),
  }
}

/** Additionne ; une valeur non renseignée compte 0 et rend le total « incomplet ». */
export function sumNutrients(items: Nutrients[]): NutrientTotals {
  const t: NutrientTotals = { kcal: 0, protein: 0, carbs: 0, fat: 0, incomplete: false }
  for (const n of items) {
    t.kcal += n.kcal
    for (const k of ['protein', 'carbs', 'fat'] as const) {
      const v = n[k]
      if (v === null) t.incomplete = true
      else t[k] += v
    }
  }
  return { ...t, kcal: round2(t.kcal), protein: round2(t.protein), carbs: round2(t.carbs), fat: round2(t.fat) }
}
