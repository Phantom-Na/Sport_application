import type { Nutrients } from '../db/types'
import { fmtInt } from '../journal/format'
import { scaleNutrients } from '../nutrition/nutrients'
import { NBSP } from '../lib/text'

/** Valeurs d'un complément relié pour sa quantité. */
export function supplementNutrients(food: { grams: number; per100: Nutrients }): Nutrients {
  return scaleNutrients(food.per100, food.grams)
}


/** « 117 kcal · 24 g prot. » ; sans protéines connues : « 117 kcal ». Un nombre ne se sépare pas de son unité. */
export function kcalProt(n: Nutrients): string {
  const kcal = `${fmtInt(n.kcal)}${NBSP}kcal`
  return n.protein === null ? kcal : `${kcal} · ${fmtInt(n.protein)}${NBSP}g prot.`
}

/** « · 2 gélules » à coller au nom : le point reste avec le nom, chaque nombre avec le mot qui suit. */
export function doseText(dose: string): string {
  return `${NBSP}· ${dose.replace(/(\d)\s+(?=\S)/g, `$1${NBSP}`)}`
}
