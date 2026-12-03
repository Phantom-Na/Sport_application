import type { FoodRef } from '../db/types'
import { normalizeText, searchFoods } from './search'
import type { Food } from './types'

const food = (ref: FoodRef, name: string): Food => ({ ref, name, per100: { kcal: 100, protein: 1, carbs: 1, fat: 1 }, source: 'ciqual' })
const foods = [
  food('ciqual:1', 'Poulet, filet, sans peau, cuit'),
  food('ciqual:2', 'Œuf, cru'),
  food('ciqual:3', 'Pâtes sèches, cuites'),
  food('ciqual:4', 'Riz blanc, cuit'),
  food('ciqual:5', 'Poulet, cuisse, rôti'),
]
const none = { favorites: new Set<FoodRef>(), recents: [] as FoodRef[] }
const names = (r: Food[]) => r.map((f) => f.name)

test('normalizeText', () => expect(normalizeText('Œuf, Pâtes ÉPAISSES')).toBe('oeuf pates epaisses'))
test('« poulet cuit » trouve le filet', () => expect(names(searchFoods('poulet cuit', foods, none))).toContain('Poulet, filet, sans peau, cuit'))
test('« poulet cuit » n’affiche pas le riz', () => expect(names(searchFoods('poulet cuit', foods, none))).not.toContain('Riz blanc, cuit'))
test('« oeuf » trouve « Œuf »', () => expect(names(searchFoods('oeuf', foods, none))).toContain('Œuf, cru'))
test('« pates » trouve « Pâtes »', () => expect(names(searchFoods('PATES', foods, none))).toContain('Pâtes sèches, cuites'))

test('favoris, puis récents, puis le reste', () => {
  const r = searchFoods('poulet', foods, { favorites: new Set<FoodRef>(['ciqual:5']), recents: ['ciqual:1'] })
  expect(names(r)).toEqual(['Poulet, cuisse, rôti', 'Poulet, filet, sans peau, cuit'])
  const r2 = searchFoods('cuit', foods, { favorites: new Set<FoodRef>(), recents: ['ciqual:4'] })
  expect(r2[0].name).toBe('Riz blanc, cuit')
})

test('requête vide → favoris puis récents uniquement', () => {
  const r = searchFoods('  ', foods, { favorites: new Set<FoodRef>(['ciqual:2']), recents: ['ciqual:3', 'ciqual:2'] })
  expect(names(r)).toEqual(['Œuf, cru', 'Pâtes sèches, cuites'])
})

test('limit par défaut 50', () => {
  const many = Array.from({ length: 80 }, (_, i) => food(`ciqual:${100 + i}`, `Aliment ${i}`))
  expect(searchFoods('a', many, none)).toHaveLength(50)
})
