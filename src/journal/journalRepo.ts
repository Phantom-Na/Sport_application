import { db } from '../db/db'
import type { Entry, Meal, Nutrients, SupplementIntake } from '../db/types'
import type { Food } from '../foods/types'
import { scaleNutrients, sumNutrients, type NutrientTotals } from '../nutrition/nutrients'
import { listIntakes } from '../supplements/supplementsRepo'

export const MEAL_NAME_SUGGESTIONS = ['Petit-déjeuner', 'Collation', 'Déjeuner', 'Goûter', 'Dîner', 'Collation du soir']

export interface MealWithEntries {
  meal: Meal
  entries: Entry[]
}

export async function createMeal(date: string, name: string, time: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.meals.add({ id, date, name: name.trim(), time })
  return id
}

export async function updateMeal(id: string, patch: { name?: string; time?: string }): Promise<void> {
  await db.meals.update(id, { ...patch, ...(patch.name !== undefined ? { name: patch.name.trim() } : {}) })
}

export async function deleteMeal(id: string): Promise<void> {
  await db.transaction('rw', db.meals, db.entries, async () => {
    await db.entries.where('mealId').equals(id).delete()
    await db.meals.delete(id)
  })
}

export async function listMealsWithEntries(date: string): Promise<MealWithEntries[]> {
  const meals = await db.meals.where('date').equals(date).toArray()
  meals.sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name, 'fr'))
  const entries = meals.length ? await db.entries.where('mealId').anyOf(meals.map((m) => m.id)).toArray() : []
  return meals.map((meal) => ({
    meal,
    entries: entries.filter((e) => e.mealId === meal.id).sort((a, b) => a.createdAt - b.createdAt),
  }))
}

let lastCreatedAt = 0
/** Horodatage strictement croissant : garde l'ordre de saisie même pour deux ajouts dans la même milliseconde. */
export function nextCreatedAt(): number {
  lastCreatedAt = Math.max(Date.now(), lastCreatedAt + 1)
  return lastCreatedAt
}

export async function addEntry(mealId: string, food: Food, grams: number): Promise<string> {
  const id = crypto.randomUUID()
  await db.entries.add({ id, mealId, foodRef: food.ref, foodName: food.name, grams, per100: { ...food.per100 }, createdAt: nextCreatedAt() })
  return id
}

export async function updateEntryGrams(id: string, grams: number): Promise<void> {
  await db.entries.update(id, { grams })
}

export async function deleteEntry(id: string): Promise<void> {
  await db.entries.delete(id)
}

export function entriesTotals(entries: Entry[]): NutrientTotals {
  return sumNutrients(entries.map((e) => scaleNutrients(e.per100, e.grams)))
}

/** Ce qui a été mangé un jour : les lignes de repas plus les prises de compléments reliées à un aliment. */
export function dayItemsOf(entries: Entry[], intakes: SupplementIntake[]): Nutrients[] {
  return [
    ...entries.map((e) => scaleNutrients(e.per100, e.grams)),
    ...intakes.flatMap((i) => (i.food ? [scaleNutrients(i.food.per100, i.food.grams)] : [])),
  ]
}

/** Total d'un jour : les lignes de repas plus les prises de compléments reliées à un aliment. */
export function dayTotalsOf(entries: Entry[], intakes: SupplementIntake[]): NutrientTotals {
  return sumNutrients(dayItemsOf(entries, intakes))
}

export async function dayTotals(date: string): Promise<NutrientTotals> {
  const meals = await listMealsWithEntries(date)
  return dayTotalsOf(meals.flatMap((m) => m.entries), await listIntakes(date))
}

export async function setExpenditure(date: string, kcal: number | null): Promise<void> {
  if (kcal === null) await db.expenditures.delete(date)
  else await db.expenditures.put({ date, kcal })
}

export async function getExpenditure(date: string): Promise<number | null> {
  return (await db.expenditures.get(date))?.kcal ?? null
}
