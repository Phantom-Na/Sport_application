import { db } from '../db/db'
import type { SavedMeal, SavedMealItem } from '../db/types'
import type { Food } from '../foods/types'
import { createMeal, listMealsWithEntries, nextCreatedAt } from '../journal/journalRepo'

export async function createSavedMeal(name: string, items: SavedMealItem[]): Promise<string> {
  const id = crypto.randomUUID()
  await db.savedMeals.add({ id, name: name.trim(), items: items.map((i) => ({ ...i, per100: { ...i.per100 } })) })
  return id
}

export async function saveMealAsTemplate(mealId: string, name: string): Promise<string> {
  const meal = await db.meals.get(mealId)
  if (!meal) throw new Error('Repas introuvable')
  const [withEntries] = (await listMealsWithEntries(meal.date)).filter((m) => m.meal.id === mealId)
  const items = withEntries.entries.map((e) => ({ foodRef: e.foodRef, foodName: e.foodName, grams: e.grams, per100: e.per100 }))
  return createSavedMeal(name, items)
}

export async function listSavedMeals(): Promise<SavedMeal[]> {
  return (await db.savedMeals.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

export async function renameSavedMeal(id: string, name: string): Promise<void> {
  await db.savedMeals.update(id, { name: name.trim() })
}

export async function updateSavedMealItems(id: string, items: SavedMealItem[]): Promise<void> {
  await db.savedMeals.update(id, { items })
}

export function addItemToSavedMeal(id: string, food: Food, grams: number): Promise<void> {
  const item: SavedMealItem = { foodRef: food.ref, foodName: food.name, grams, per100: { ...food.per100 } }
  return editItems(id, (items) => [...items, item])
}

async function editItems(id: string, change: (items: SavedMealItem[]) => SavedMealItem[]): Promise<void> {
  await db.transaction('rw', db.savedMeals, async () => {
    const saved = await db.savedMeals.get(id)
    if (!saved) throw new Error('Repas enregistré introuvable')
    await db.savedMeals.update(id, { items: change(saved.items) })
  })
}

/** Change les grammes de la ligne n° index, en relisant le modèle dans la transaction. */
export function updateSavedMealItemGrams(id: string, index: number, grams: number): Promise<void> {
  return editItems(id, (items) => items.map((it, j) => (j === index ? { ...it, grams } : it)))
}

/** Retire la ligne n° index, en relisant le modèle dans la transaction. */
export function removeSavedMealItem(id: string, index: number): Promise<void> {
  return editItems(id, (items) => items.filter((_, j) => j !== index))
}

export async function deleteSavedMeal(id: string): Promise<void> {
  await db.savedMeals.delete(id)
}

export async function addSavedMealToMeal(savedId: string, mealId: string): Promise<void> {
  const saved = await db.savedMeals.get(savedId)
  if (!saved) throw new Error('Repas enregistré introuvable')
  await db.entries.bulkAdd(
    saved.items.map((i) => ({
      id: crypto.randomUUID(),
      mealId,
      foodRef: i.foodRef,
      foodName: i.foodName,
      grams: i.grams,
      per100: { ...i.per100 },
      createdAt: nextCreatedAt(),
    })),
  )
}

export async function addSavedMealAsNewMeal(savedId: string, date: string, time: string): Promise<string> {
  const saved = await db.savedMeals.get(savedId)
  if (!saved) throw new Error('Repas enregistré introuvable')
  const mealId = await createMeal(date, saved.name, time)
  await addSavedMealToMeal(savedId, mealId)
  return mealId
}
