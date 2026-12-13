import { db } from '../db/db'
import type { CustomFood, FoodRef, Nutrients, Portion } from '../db/types'
import type { CiqualFile, CiqualRow, Food } from './types'

export class CiqualUnavailableError extends Error {
  constructor() {
    super("La table d'aliments n'est pas disponible pour l'instant.")
  }
}

let ciqualPromise: Promise<CiqualFile> | null = null

export function resetCiqualCache(): void {
  ciqualPromise = null
}

export function loadCiqual(): Promise<CiqualFile> {
  if (!ciqualPromise) {
    ciqualPromise = (async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}ciqual-foods.json`)
        if (!res.ok) throw new Error(String(res.status))
        return (await res.json()) as CiqualFile
      } catch {
        throw new CiqualUnavailableError()
      }
    })()
    ciqualPromise.catch(() => {
      ciqualPromise = null
    })
  }
  return ciqualPromise
}

export function rowToFood(row: CiqualRow): Food {
  const [code, name, kcal, protein, carbs, fat, fiber, sugars, salt, calcium, iron, magnesium, potassium, zinc, vitD, vitC, vitB12] = row
  const per100: Nutrients = { kcal, protein, carbs, fat }
  if (row.length >= 17) {
    const v = (x: number | null | undefined) => x ?? null
    Object.assign(per100, { fiber: v(fiber), sugars: v(sugars), salt: v(salt) })
    per100.micros = { calcium: v(calcium), iron: v(iron), magnesium: v(magnesium), potassium: v(potassium), zinc: v(zinc), vitD: v(vitD), vitC: v(vitC), vitB12: v(vitB12) }
  }
  return { ref: `ciqual:${code}`, name, per100, source: 'ciqual' }
}

export function customToFood(c: CustomFood): Food {
  return { ref: `custom:${c.id}`, name: c.name, per100: c.per100, source: 'custom' }
}

export async function listCustomFoods(): Promise<Food[]> {
  const rows = await db.customFoods.toArray()
  return rows.map(customToFood).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

/** Retire `code` de tout aliment perso autre que `keepId` (à appeler dans une transaction sur customFoods). */
async function releaseBarcode(code: string, keepId: string): Promise<void> {
  const holders = await db.customFoods.filter((f) => f.barcode === code && f.id !== keepId).toArray()
  for (const { barcode: _gone, ...rest } of holders) await db.customFoods.put(rest)
}

/** Valeurs pour 100 g d'un aliment perso : les 4 macros, puis fibres, sucres et sel facultatifs. */
export interface CustomPer100 {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber?: number | null
  sugars?: number | null
  salt?: number | null
}

/**
 * Crée ou modifie un aliment perso. `barcode` donné : posé sur cet aliment et retiré de tout autre ;
 * absent : l'aliment garde le code qu'il avait.
 */
export async function saveCustomFood(input: {
  id?: string
  name: string
  per100: CustomPer100
  barcode?: string
}): Promise<FoodRef> {
  const id = input.id ?? crypto.randomUUID()
  await db.transaction('rw', db.customFoods, async () => {
    const barcode = input.barcode ?? (input.id ? (await db.customFoods.get(id))?.barcode : undefined)
    if (input.barcode) await releaseBarcode(input.barcode, id)
    const { fiber, sugars, salt, ...macros } = input.per100
    const per100: Nutrients = { ...macros }
    // Une valeur facultative vide n'est pas enregistrée (non renseignée).
    for (const [k, v] of [['fiber', fiber], ['sugars', sugars], ['salt', salt]] as const) if (v != null) per100[k] = v
    const food: CustomFood = { id, name: input.name.trim(), per100 }
    if (barcode) food.barcode = barcode
    await db.customFoods.put(food)
  })
  return `custom:${id}`
}

export async function findCustomFoodByBarcode(code: string): Promise<CustomFood | undefined> {
  return db.customFoods.filter((f) => f.barcode === code).first()
}

/** Donne `code` à l'aliment `id` (ses valeurs ne changent pas) et le retire de tout autre. */
export async function attachBarcode(id: string, code: string): Promise<void> {
  await db.transaction('rw', db.customFoods, async () => {
    const food = await db.customFoods.get(id)
    if (!food) return
    await releaseBarcode(code, id)
    await db.customFoods.put({ ...food, barcode: code })
  })
}

export async function removeBarcode(id: string): Promise<void> {
  await db.transaction('rw', db.customFoods, async () => {
    const food = await db.customFoods.get(id)
    if (!food) return
    const { barcode: _gone, ...rest } = food
    await db.customFoods.put(rest)
  })
}

/** Aliments perso sans code-barres (recettes exclues), par ordre alphabétique. */
export async function listCustomFoodsWithoutBarcode(): Promise<CustomFood[]> {
  const rows = await db.customFoods.filter((f) => !f.barcode && !f.recipe).toArray()
  return rows.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

export async function deleteCustomFood(id: string): Promise<void> {
  await db.transaction('rw', db.customFoods, db.portions, db.favorites, async () => {
    const ref: FoodRef = `custom:${id}`
    await db.customFoods.delete(id)
    await db.portions.where('foodRef').equals(ref).delete()
    await db.favorites.delete(ref)
  })
}

export async function listPortions(ref: FoodRef): Promise<Portion[]> {
  const rows = await db.portions.where('foodRef').equals(ref).toArray()
  return rows.sort((a, b) => a.grams - b.grams)
}

export async function addPortion(ref: FoodRef, name: string, grams: number): Promise<string> {
  const id = crypto.randomUUID()
  await db.portions.add({ id, foodRef: ref, name: name.trim(), grams })
  return id
}

export async function deletePortion(id: string): Promise<void> {
  await db.portions.delete(id)
}

export async function listFavorites(): Promise<Set<FoodRef>> {
  return new Set((await db.favorites.toArray()).map((f) => f.foodRef))
}

export async function toggleFavorite(ref: FoodRef): Promise<boolean> {
  return db.transaction('rw', db.favorites, async () => {
    if (await db.favorites.get(ref)) {
      await db.favorites.delete(ref)
      return false
    }
    await db.favorites.put({ foodRef: ref })
    return true
  })
}

export async function recentFoodRefs(limit = 20): Promise<FoodRef[]> {
  const seen = new Set<FoodRef>()
  await db.entries
    .orderBy('createdAt')
    .reverse()
    .until(() => seen.size >= limit)
    .each((e) => {
      seen.add(e.foodRef)
    })
  return [...seen].slice(0, limit)
}
