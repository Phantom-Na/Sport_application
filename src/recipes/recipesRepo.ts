import { db } from '../db/db'
import type { CustomFood, FoodRef, RecipeData } from '../db/types'
import { deleteCustomFood } from '../foods/foodsRepo'
import { PART_NAME, RECIPE_NAME_MAX, partGrams, recipePer100 } from './recipeMath'

function copyRecipe(r: RecipeData): RecipeData {
  const copy: RecipeData = { items: r.items.map((i) => ({ ...i, per100: { ...i.per100 } })) }
  if (r.cookedGrams !== undefined) copy.cookedGrams = r.cookedGrams
  if (r.servings !== undefined) copy.servings = r.servings
  return copy
}

/**
 * Crée ou modifie une recette : un aliment perso dont les valeurs pour 100 g sont calculées, et dont la portion
 * « 1 part » suit le nombre de parts (retirée sans parts). Les repas déjà notés gardent leur copie.
 */
export async function saveRecipe(input: { id?: string; name: string; recipe: RecipeData }): Promise<FoodRef> {
  const id = input.id ?? crypto.randomUUID()
  const ref: FoodRef = `custom:${id}`
  const recipe = copyRecipe(input.recipe)
  const food: CustomFood = { id, name: input.name.trim().slice(0, RECIPE_NAME_MAX), per100: recipePer100(recipe), recipe }
  const grams = partGrams(recipe)
  await db.transaction('rw', db.customFoods, db.portions, async () => {
    await db.customFoods.put(food)
    await db.portions.where('foodRef').equals(ref).and((p) => p.name === PART_NAME).delete()
    if (grams !== null) await db.portions.add({ id: crypto.randomUUID(), foodRef: ref, name: PART_NAME, grams })
  })
  return ref
}

/** Recettes, par ordre alphabétique. */
export async function listRecipes(): Promise<CustomFood[]> {
  const rows = await db.customFoods.filter((f) => !!f.recipe).toArray()
  return rows.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

/** Retire la recette, ses portions et son favori (les repas déjà notés gardent leur copie). */
export function deleteRecipe(id: string): Promise<void> {
  return deleteCustomFood(id)
}
