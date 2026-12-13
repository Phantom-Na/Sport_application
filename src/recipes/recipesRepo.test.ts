import { db } from '../db/db'
import type { RecipeData, SavedMealItem } from '../db/types'
import { addPortion, customToFood, deleteCustomFood, saveCustomFood } from '../foods/foodsRepo'
import { addEntry, createMeal } from '../journal/journalRepo'
import { resetDb } from '../test/resetDb'
import { PART_NAME, recipePer100 } from './recipeMath'
import { deleteRecipe, listRecipes, saveRecipe } from './recipesRepo'

const pates: SavedMealItem = { foodRef: 'ciqual:1', foodName: 'Pâtes', grams: 500, per100: { kcal: 350, protein: 12, carbs: 70, fat: 1.5 } }
const boeuf: SavedMealItem = { foodRef: 'ciqual:2', foodName: 'Bœuf', grams: 400, per100: { kcal: 170, protein: 20, carbs: 0, fat: 5 } }
const bolo: RecipeData = { items: [pates, boeuf], cookedGrams: 2100, servings: 6 }
const idOf = (ref: string) => ref.slice('custom:'.length)
const partPortions = async (ref: string) =>
  (await db.portions.where('foodRef').equals(ref).toArray()).filter((p) => p.name === PART_NAME)

beforeEach(async () => {
  await resetDb()
})

test('saveRecipe crée l\'aliment, ses valeurs et la portion « 1 part »', async () => {
  const long = 'B'.repeat(70)
  const ref = await saveRecipe({ name: `  ${long}  `, recipe: bolo })
  expect(ref).toMatch(/^custom:/)
  const row = await db.customFoods.get(idOf(ref))
  expect(row?.name).toBe('B'.repeat(60))
  expect(row?.per100).toEqual(recipePer100(bolo))
  expect(row?.recipe).toEqual(bolo)
  expect(row?.recipe).not.toBe(bolo)
  expect(await partPortions(ref)).toEqual([expect.objectContaining({ foodRef: ref, name: '1 part', grams: 350 })])
})

test('modifier : même id, portion recalculée ; sans parts, portion retirée', async () => {
  const ref = await saveRecipe({ name: 'Bolo', recipe: bolo })
  await addPortion(ref, 'Une louche', 120)
  const again = await saveRecipe({ id: idOf(ref), name: 'Bolo', recipe: { ...bolo, servings: 4 } })
  expect(again).toBe(ref)
  expect(await db.customFoods.count()).toBe(1)
  expect((await partPortions(ref)).map((p) => p.grams)).toEqual([525])
  await saveRecipe({ id: idOf(ref), name: 'Bolo', recipe: { items: bolo.items, cookedGrams: 2100 } })
  expect(await partPortions(ref)).toEqual([])
  expect((await db.portions.where('foodRef').equals(ref).toArray()).map((p) => p.name)).toEqual(['Une louche'])
})

test('les repas déjà notés ne changent pas', async () => {
  const ref = await saveRecipe({ name: 'Bolo', recipe: bolo })
  const before = (await db.customFoods.get(idOf(ref)))!
  const meal = await createMeal('2026-12-13', 'Déjeuner', '12:30')
  const entryId = await addEntry(meal, customToFood(before), 350)
  await saveRecipe({ id: idOf(ref), name: 'Bolo', recipe: { ...bolo, cookedGrams: 1500 } })
  expect((await db.entries.get(entryId))?.per100).toEqual(before.per100)
})

test('listRecipes ne rend que les recettes ; deleteRecipe retire l\'aliment et ses portions', async () => {
  await saveCustomFood({ name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  const ref = await saveRecipe({ name: 'Bolo', recipe: bolo })
  await saveRecipe({ name: 'Chili', recipe: { items: [boeuf] } })
  expect((await listRecipes()).map((r) => r.name)).toEqual(['Bolo', 'Chili'])
  await deleteRecipe(idOf(ref))
  expect((await listRecipes()).map((r) => r.name)).toEqual(['Chili'])
  expect(await db.portions.where('foodRef').equals(ref).count()).toBe(0)
})

test('un ingrédient supprimé ensuite : la recette garde sa copie', async () => {
  const sauceRef = await saveCustomFood({ name: 'Sauce', per100: { kcal: 40, protein: 1.5, carbs: 7, fat: 1 } })
  const sauce: SavedMealItem = { foodRef: sauceRef, foodName: 'Sauce', grams: 300, per100: { kcal: 40, protein: 1.5, carbs: 7, fat: 1 } }
  await saveRecipe({ name: 'Bolo', recipe: { items: [pates, sauce] } })
  await deleteCustomFood(idOf(sauceRef))
  expect((await listRecipes())[0].recipe?.items).toEqual([pates, sauce])
})

test('pas de portion « 1 part » de 0 g', async () => {
  const ref = await saveRecipe({ name: 'Bolo', recipe: { items: bolo.items, cookedGrams: 2, servings: 6 } })
  expect(await partPortions(ref)).toEqual([])
})
