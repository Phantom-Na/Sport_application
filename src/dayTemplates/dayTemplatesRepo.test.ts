import { db } from '../db/db'
import type { SavedMealItem } from '../db/types'
import { addEntry, createMeal, listMealsWithEntries } from '../journal/journalRepo'
import { resetDb } from '../test/resetDb'
import {
  applyDayTemplate,
  dayTemplateTotals,
  deleteDayTemplate,
  findDayTemplateByName,
  listDayTemplates,
  renameDayTemplate,
  saveDayAsTemplate,
} from './dayTemplatesRepo'

const D = '2026-12-10'
const D2 = '2026-12-11'
const avoine: SavedMealItem = { foodRef: 'ciqual:1', foodName: "Flocons d'avoine", grams: 80, per100: { kcal: 375, protein: 13, carbs: 60, fat: 7 } }
const whey: SavedMealItem = { foodRef: 'custom:w', foodName: 'Whey', grams: 30, per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } }
const banane: SavedMealItem = { foodRef: 'ciqual:2', foodName: 'Banane', grams: 120, per100: { kcal: 90, protein: 1, carbs: 20, fat: null } }
const asFood = (i: SavedMealItem) => ({ ref: i.foodRef, name: i.foodName, per100: i.per100, source: 'ciqual' as const })
const copyOf = (e: { foodRef: string; foodName: string; grams: number; per100: unknown }) => ({
  foodRef: e.foodRef,
  foodName: e.foodName,
  grams: e.grams,
  per100: e.per100,
})

beforeEach(resetDb)

test('enregistrer une journée copie les repas qui ont des aliments', async () => {
  const dej = await createMeal(D, 'Déjeuner', '12:30')
  const petit = await createMeal(D, 'Petit-déjeuner', '07:30')
  await createMeal(D, 'Dîner', '20:00')
  await addEntry(petit, asFood(avoine), 80)
  await addEntry(dej, asFood(whey), 30)
  await addEntry(dej, asFood(banane), 120)
  const id = await saveDayAsTemplate(D, '  Jour de muscu  ')
  const [t] = await listDayTemplates()
  expect(t).toEqual({
    id,
    name: 'Jour de muscu',
    meals: [
      { name: 'Petit-déjeuner', time: '07:30', items: [avoine] },
      { name: 'Déjeuner', time: '12:30', items: [whey, banane] },
    ],
  })
})

test('même nom (accents et majuscules) : remplacée, même id', async () => {
  const petit = await createMeal(D, 'Petit-déjeuner', '07:30')
  await addEntry(petit, asFood(avoine), 80)
  const id = await saveDayAsTemplate(D, 'Journée type')
  expect((await findDayTemplateByName(' JOURNEE type '))?.id).toBe(id)
  expect(await findDayTemplateByName('Autre')).toBeUndefined()
  await addEntry(petit, asFood(whey), 30)
  expect(await saveDayAsTemplate(D, 'journee type')).toBe(id)
  const all = await listDayTemplates()
  expect(all).toHaveLength(1)
  expect(all[0].meals[0].items).toEqual([avoine, whey])
})

test('remettre : repas de même nom réutilisés une fois, les autres créés à leur heure', async () => {
  await db.dayTemplates.put({
    id: 't1',
    name: 'Prise',
    meals: [
      { name: 'Petit-déjeuner', time: '07:30', items: [avoine] },
      { name: 'Collation', time: '10:00', items: [whey] },
      { name: 'Collation', time: '16:00', items: [banane] },
    ],
  })
  const mine = await createMeal(D2, 'collation', '11:00')
  await addEntry(mine, asFood(banane), 50)
  await applyDayTemplate('t1', D2)
  const day = await listMealsWithEntries(D2)
  expect(day.map(({ meal }) => [meal.name, meal.time])).toEqual([
    ['Petit-déjeuner', '07:30'],
    ['collation', '11:00'],
    ['Collation', '16:00'],
  ])
  expect(day.map(({ entries }) => entries.map(copyOf))).toEqual([[avoine], [{ ...banane, grams: 50 }, whey], [banane]])
  expect(day[1].meal.id).toBe(mine)
})

test("remettre sur un autre jour que celui enregistré : rien n'est écrit sur la date d'origine", async () => {
  const petit = await createMeal(D, 'Petit-déjeuner', '07:30')
  await addEntry(petit, asFood(avoine), 80)
  const id = await saveDayAsTemplate(D, 'Journée type')
  await applyDayTemplate(id, D2)
  expect((await listMealsWithEntries(D)).flatMap((m) => m.entries)).toHaveLength(1)
  const other = await listMealsWithEntries(D2)
  expect(other.map(({ meal }) => meal.name)).toEqual(['Petit-déjeuner'])
  expect(other[0].entries.map(copyOf)).toEqual([avoine])
})

test('un aliment ou une recette supprimés ensuite : la journée type se remet quand même', async () => {
  await db.customFoods.put({ id: 'w', name: 'Whey', per100: whey.per100 })
  await db.dayTemplates.put({ id: 't1', name: 'Prise', meals: [{ name: 'Collation', time: '10:00', items: [whey] }] })
  await db.customFoods.delete('w')
  await applyDayTemplate('t1', D2)
  expect((await listMealsWithEntries(D2))[0].entries.map(copyOf)).toEqual([whey])
})

test('une journée type disparue ne fait rien', async () => {
  await applyDayTemplate('absente', D2)
  expect(await db.meals.count()).toBe(0)
})

test('dayTemplateTotals additionne kcal et protéines', () => {
  const totals = dayTemplateTotals({
    id: 't1',
    name: 'Prise',
    meals: [
      { name: 'Petit-déjeuner', time: '07:30', items: [avoine] },
      { name: 'Collation', time: '10:00', items: [whey, banane] },
    ],
  })
  // 80 g d'avoine = 300 kcal / 10,4 g ; 30 g de whey = 114 kcal / 23,4 g ; 120 g de banane = 108 kcal / 1,2 g.
  expect(totals.kcal).toBeCloseTo(522)
  expect(totals.protein).toBeCloseTo(35)
  expect(totals.incomplete).toBe(true)
})

test('renommer et supprimer', async () => {
  await db.dayTemplates.put({ id: 't1', name: 'Prise', meals: [] })
  await renameDayTemplate('t1', '  Repos  ')
  expect((await listDayTemplates()).map((t) => t.name)).toEqual(['Repos'])
  await renameDayTemplate('t1', '   ')
  expect((await listDayTemplates()).map((t) => t.name)).toEqual(['Repos'])
  await deleteDayTemplate('t1')
  expect(await listDayTemplates()).toEqual([])
})
