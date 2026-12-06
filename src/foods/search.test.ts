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

describe('pluriels et ordre des résultats (table Ciqual 2025)', () => {
  const more = [
    food('ciqual:10', "Sardine, à l'huile, appertisée, égouttée"),
    food('ciqual:11', 'Pois chiche, cuit'),
    food('ciqual:12', 'Lentille corail, cuite'),
    food('ciqual:13', 'Jujube, séché'),
    food('ciqual:14', 'Laitue, crue'),
    food('ciqual:15', 'Lait entier, UHT'),
  ]
  test('un mot au pluriel trouve l’aliment au singulier', () => {
    expect(names(searchFoods('sardines', more, none))).toContain("Sardine, à l'huile, appertisée, égouttée")
    expect(names(searchFoods('pois chiches', more, none))).toContain('Pois chiche, cuit')
    expect(names(searchFoods('lentilles', more, none))).toContain('Lentille corail, cuite')
  })
  test('un mot court n’est pas raccourci (« jus » ne trouve pas « Jujube »)', () => {
    expect(names(searchFoods('jus', more, none))).toEqual([])
  })
  test('« pates » ne trouve pas le pâté (même mot sans accents)', () => {
    const p = [food('ciqual:20', 'Pâté breton'), food('ciqual:21', 'Pâtes sèches, standard, crues')]
    expect(names(searchFoods('pates', p, none))).toEqual(['Pâtes sèches, standard, crues'])
  })
  test('« oeufs » : l’œuf passe avant les plats dont le nom est au pluriel', () => {
    const p = [food('ciqual:22', 'Oeufs au lait, rayon frais'), food('ciqual:23', 'Oeuf cru'), food('ciqual:24', 'Oeufs de saumon')]
    expect(names(searchFoods('oeufs', p, none))[0]).toBe('Oeuf cru')
  })
  test('« lait » met « Lait … » avant « Laitue »', () => {
    expect(names(searchFoods('lait', more, none))).toEqual(['Lait entier, UHT', 'Laitue, crue'])
  })
})

describe('cuit avant cru (l’utilisateur pèse cuit)', () => {
  test('« riz » : le riz cuit passe avant le riz cru', () => {
    const r = [food('ciqual:30', 'Riz blanc, cru'), food('ciqual:31', 'Riz blanc, cuit, sans sel ajouté')]
    expect(names(searchFoods('riz', r, none))).toEqual(['Riz blanc, cuit, sans sel ajouté', 'Riz blanc, cru'])
  })
  test('« pates » : les pâtes cuites passent avant les crues', () => {
    const r = [food('ciqual:32', 'Pâtes sèches, standard, crues'), food('ciqual:33', 'Pâtes sèches, standard, cuites, sans sel ajouté')]
    expect(names(searchFoods('pates', r, none))).toEqual(['Pâtes sèches, standard, cuites, sans sel ajouté', 'Pâtes sèches, standard, crues'])
  })
  test('« pois chiche » : bouilli, puis appertisé, puis sec', () => {
    const r = [food('ciqual:34', 'Pois chiche, sec'), food('ciqual:35', "Pois chiche, bouilli à l'eau"), food('ciqual:41', 'Pois chiche, appertisé, égoutté')]
    expect(names(searchFoods('pois chiche', r, none))).toEqual(["Pois chiche, bouilli à l'eau", 'Pois chiche, appertisé, égoutté', 'Pois chiche, sec'])
  })
  test('« riz » : tout riz cuit passe avant un riz cru au nom différent, et avant les plats', () => {
    const r = [food('ciqual:38', 'Riz thaï ou basmati, cru'), food('ciqual:39', 'Riz cantonais, préemballé'), food('ciqual:40', 'Riz thaï, cuit, sans sel ajouté')]
    expect(names(searchFoods('riz', r, none))).toEqual(['Riz thaï, cuit, sans sel ajouté', 'Riz cantonais, préemballé', 'Riz thaï ou basmati, cru'])
  })
  test('hors féculents, le cru garde sa place (« tomate »)', () => {
    const r = [food('ciqual:36', 'Tomate, crue'), food('ciqual:37', 'Tomate farcie, cuite')]
    expect(names(searchFoods('tomate', r, none))).toEqual(['Tomate, crue', 'Tomate farcie, cuite'])
  })
})
