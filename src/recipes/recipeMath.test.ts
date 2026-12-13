import type { SavedMealItem } from '../db/types'
import { missingValues, partGrams, rawGrams, recipePer100, recipeWeight } from './recipeMath'

const pates: SavedMealItem = { foodRef: 'ciqual:1', foodName: 'Pâtes', grams: 500, per100: { kcal: 350, protein: 12, carbs: 70, fat: 1.5 } }
const boeuf: SavedMealItem = { foodRef: 'ciqual:2', foodName: 'Bœuf', grams: 400, per100: { kcal: 170, protein: 20, carbs: 0, fat: 5 } }
const sauce: SavedMealItem = { foodRef: 'custom:s', foodName: 'Sauce', grams: 300, per100: { kcal: 40, protein: 1.5, carbs: 7, fat: null } }
const items = [pates, boeuf, sauce]

test('poids : brut sans poids cuit, cuit sinon', () => {
  expect(rawGrams(items)).toBe(1200)
  expect(recipeWeight({ items })).toBe(1200)
  expect(recipeWeight({ items, cookedGrams: 2100 })).toBe(2100)
})

test('pour 100 g : total ÷ poids × 100', () => {
  const p = recipePer100({ items, cookedGrams: 2100 })
  expect(p.kcal).toBe(121.43)
  expect(p.protein).toBe(6.88)
  expect(p.carbs).toBe(17.67)
})

test('une valeur absente partout reste vide, présente chez certains : leur somme', () => {
  expect(recipePer100({ items, cookedGrams: 2100 }).fat).toBe(1.31)
  expect(recipePer100({ items: [sauce] }).fat).toBeNull()
})

test('poids nul : aucune division par zéro', () => {
  const p = recipePer100({ items: [] })
  expect(p).toEqual({ kcal: 0, protein: null, carbs: null, fat: null })
})

test('missingValues : les ingrédients et les valeurs qui leur manquent', () => {
  expect(missingValues(items)).toEqual([{ foodName: 'Sauce', keys: ['fat'] }])
  expect(missingValues([pates, boeuf])).toEqual([])
})

test('partGrams : poids ÷ parts arrondi au gramme, null sans parts', () => {
  expect(partGrams({ items, cookedGrams: 2100, servings: 6 })).toBe(350)
  expect(partGrams({ items, cookedGrams: 2100 })).toBeNull()
  expect(partGrams({ items, cookedGrams: 1000, servings: 3 })).toBe(333)
})

test('partGrams : une part arrondie à 0 g n\'existe pas', () => {
  expect(partGrams({ items, cookedGrams: 2, servings: 6 })).toBeNull()
  expect(partGrams({ items, cookedGrams: 3, servings: 6 })).toBe(1)
})

test('recette : nouvelles valeurs additionnées, marquées partielles si un ingrédient ne les a pas', () => {
  const its: SavedMealItem[] = [
    { foodRef: 'ciqual:1', foodName: 'A', grams: 100, per100: { kcal: 100, protein: 10, carbs: 10, fat: 1, fiber: 4, micros: { iron: 2 } } },
    { foodRef: 'custom:x', foodName: 'B', grams: 100, per100: { kcal: 50, protein: 5, carbs: 5, fat: 1 } },
  ]
  const p = recipePer100({ items: its })
  expect(p.fiber).toBe(2)
  expect(p.micros?.iron).toBe(1)
  expect(p.sugars).toBeNull()
  expect(p.micros?.vitD).toBeNull()
  expect(p.partial).toEqual(['fiber', 'iron'])
})

test('recette dans une recette : la marque partielle se propage', () => {
  const inner: SavedMealItem = {
    foodRef: 'custom:r',
    foodName: 'R',
    grams: 100,
    per100: { kcal: 100, protein: 10, carbs: 10, fat: 1, fiber: 2, partial: ['fiber'] },
  }
  const full: SavedMealItem = { foodRef: 'ciqual:1', foodName: 'A', grams: 100, per100: { kcal: 100, protein: 10, carbs: 10, fat: 1, fiber: 4 } }
  expect(recipePer100({ items: [inner, full] }).partial).toEqual(['fiber'])
})

test('recette : macro manquante dans un ingrédient → partielle', () => {
  const its: SavedMealItem[] = [
    { foodRef: 'ciqual:1', foodName: 'A', grams: 100, per100: { kcal: 100, protein: 10, carbs: 10, fat: 1 } },
    { foodRef: 'ciqual:2', foodName: 'Sel', grams: 1, per100: { kcal: 0, protein: null, carbs: 0, fat: 0 } },
  ]
  expect(recipePer100({ items: its }).partial).toEqual(['protein'])
})

test('recette complète : pas de marque partielle', () => {
  expect(recipePer100({ items: [pates, boeuf] }).partial).toBeUndefined()
})
