import type { Nutrients } from '../db/types'
import { fmtInt } from '../journal/format'
import { scaleNutrients } from '../nutrition/nutrients'

/** Valeurs d'un complément relié pour sa quantité. */
export function supplementNutrients(food: { grams: number; per100: Nutrients }): Nutrients {
  return scaleNutrients(food.per100, food.grams)
}

/** « 117 kcal · 24 g prot. » ; sans protéines connues : « 117 kcal ». */
export function kcalProt(n: Nutrients): string {
  return n.protein === null ? `${fmtInt(n.kcal)} kcal` : `${fmtInt(n.kcal)} kcal · ${fmtInt(n.protein)} g prot.`
}
