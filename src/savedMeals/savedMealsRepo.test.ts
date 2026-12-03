import { db } from '../db/db'
import type { Food } from '../foods/types'
import { addEntry, createMeal, listMealsWithEntries } from '../journal/journalRepo'
import { resetDb } from '../test/resetDb'
import {
  addSavedMealAsNewMeal,
  addItemToSavedMeal,
  addSavedMealToMeal,
  createSavedMeal,
  deleteSavedMeal,
  listSavedMeals,
  renameSavedMeal,
  saveMealAsTemplate,
  updateSavedMealItems,
} from './savedMealsRepo'

const oats: Food = { ref: 'ciqual:1', name: "Flocons d'avoine", per100: { kcal: 375, protein: 13, carbs: 60, fat: 7 }, source: 'ciqual' }
const whey: Food = { ref: 'custom:w', name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 }, source: 'custom' }

beforeEach(resetDb)

async function breakfast() {
  const mealId = await createMeal('2026-11-20', 'Petit-déjeuner', '07:30')
  await addEntry(mealId, oats, 80)
  await addEntry(mealId, whey, 30)
  return mealId
}

test('modèle créé depuis un repas : copie des lignes', async () => {
  const id = await saveMealAsTemplate(await breakfast(), 'Mon petit-déj')
  const [saved] = await listSavedMeals()
  expect(saved.id).toBe(id)
  expect(saved.name).toBe('Mon petit-déj')
  expect(saved.items).toEqual([
    { foodRef: 'ciqual:1', foodName: "Flocons d'avoine", grams: 80, per100: oats.per100 },
    { foodRef: 'custom:w', foodName: 'Whey', grams: 30, per100: whey.per100 },
  ])
})

test('ajout comme nouveau repas : nom du modèle et mêmes lignes', async () => {
  const id = await saveMealAsTemplate(await breakfast(), 'Mon petit-déj')
  await addSavedMealAsNewMeal(id, '2026-11-21', '08:00')
  const [m] = await listMealsWithEntries('2026-11-21')
  expect(m.meal).toMatchObject({ name: 'Mon petit-déj', time: '08:00' })
  expect(m.entries.map((e) => [e.foodName, e.grams])).toEqual([["Flocons d'avoine", 80], ['Whey', 30]])
})

test('ajout dans un repas existant', async () => {
  const id = await createSavedMeal('Shaker', [{ foodRef: 'custom:w', foodName: 'Whey', grams: 30, per100: whey.per100 }])
  const mealId = await createMeal('2026-11-21', 'Collation', '10:00')
  await addSavedMealToMeal(id, mealId)
  expect(await db.entries.where('mealId').equals(mealId).count()).toBe(1)
})

test('modifier le modèle ne change pas le journal', async () => {
  const id = await saveMealAsTemplate(await breakfast(), 'Mon petit-déj')
  await addSavedMealAsNewMeal(id, '2026-11-21', '08:00')
  await updateSavedMealItems(id, [{ foodRef: 'ciqual:1', foodName: "Flocons d'avoine", grams: 120, per100: oats.per100 }])
  await renameSavedMeal(id, 'Gros petit-déj')
  const [m] = await listMealsWithEntries('2026-11-21')
  expect(m.meal.name).toBe('Mon petit-déj')
  expect(m.entries.map((e) => e.grams)).toEqual([80, 30])
  await deleteSavedMeal(id)
  expect(await listSavedMeals()).toEqual([])
  expect(await db.entries.count()).toBe(4)
})

test('ajouter une ligne à un modèle existant (à la suite)', async () => {
  const id = await createSavedMeal('Collation', [{ foodRef: oats.ref, foodName: oats.name, grams: 50, per100: oats.per100 }])
  await addItemToSavedMeal(id, whey, 30)
  const [saved] = await listSavedMeals()
  expect(saved.items.map((i) => [i.foodName, i.grams])).toEqual([["Flocons d'avoine", 50], ['Whey', 30]])
})
