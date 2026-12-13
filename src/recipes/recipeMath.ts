import type { Nutrients, RecipeData, SavedMealItem } from '../db/types'
import { scaleNutrients } from '../nutrition/nutrients'

export const RECIPE_NAME_MAX = 60
export const GRAMS_MAX = 20000
export const SERVINGS_MAX = 50
/** Nom de la portion tenue à jour d'après le nombre de parts. */
export const PART_NAME = '1 part'

type MacroKey = 'protein' | 'carbs' | 'fat'
const MACROS: MacroKey[] = ['protein', 'carbs', 'fat']
const round2 = (n: number) => Math.round(n * 100) / 100

/** Somme des grammes des ingrédients (poids cru). */
export function rawGrams(items: SavedMealItem[]): number {
  return items.reduce((sum, i) => sum + i.grams, 0)
}

/** Poids de la recette : le poids cuit s'il est donné, sinon celui des ingrédients. */
export function recipeWeight(r: RecipeData): number {
  return r.cookedGrams ?? rawGrams(r.items)
}

/**
 * Valeurs pour 100 g : total des ingrédients ÷ poids × 100. Une valeur qu'aucun ingrédient n'a reste vide ; si seuls
 * certains l'ont, on garde leur somme (une pincée de sel sans protéines ne met pas les protéines du plat à zéro).
 */
export function recipePer100(r: RecipeData): Nutrients {
  const weight = recipeWeight(r)
  if (weight <= 0) return { kcal: 0, protein: null, carbs: null, fat: null }
  const scaled = r.items.map((i) => scaleNutrients(i.per100, i.grams))
  const per100 = (total: number) => round2((total * 100) / weight)
  const macro = (k: MacroKey) => {
    const known = scaled.map((n) => n[k]).filter((v): v is number => v !== null)
    return known.length === 0 ? null : per100(known.reduce((a, b) => a + b, 0))
  }
  return { kcal: per100(scaled.reduce((a, n) => a + n.kcal, 0)), protein: macro('protein'), carbs: macro('carbs'), fat: macro('fat') }
}

/** Ingrédients auxquels manque au moins une valeur, avec lesquelles. */
export function missingValues(items: SavedMealItem[]): { foodName: string; keys: MacroKey[] }[] {
  return items
    .map((i) => ({ foodName: i.foodName, keys: MACROS.filter((k) => i.per100[k] === null) }))
    .filter((m) => m.keys.length > 0)
}

/** Grammes d'une part, arrondis au gramme ; `null` sans nombre de parts, ou si la part ferait moins de 1 g. */
export function partGrams(r: RecipeData): number | null {
  if (!r.servings) return null
  const grams = Math.round(recipeWeight(r) / r.servings)
  return grams >= 1 ? grams : null
}
