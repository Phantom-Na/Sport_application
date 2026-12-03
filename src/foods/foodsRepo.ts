import { db } from '../db/db'
import type { CustomFood, FoodRef, Portion } from '../db/types'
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

export function rowToFood([code, name, kcal, protein, carbs, fat]: CiqualRow): Food {
  return { ref: `ciqual:${code}`, name, per100: { kcal, protein, carbs, fat }, source: 'ciqual' }
}

export function customToFood(c: CustomFood): Food {
  return { ref: `custom:${c.id}`, name: c.name, per100: c.per100, source: 'custom' }
}

export async function listCustomFoods(): Promise<Food[]> {
  const rows = await db.customFoods.toArray()
  return rows.map(customToFood).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

export async function saveCustomFood(input: {
  id?: string
  name: string
  per100: { kcal: number; protein: number; carbs: number; fat: number }
}): Promise<FoodRef> {
  const id = input.id ?? crypto.randomUUID()
  await db.customFoods.put({ id, name: input.name.trim(), per100: { ...input.per100 } })
  return `custom:${id}`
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
