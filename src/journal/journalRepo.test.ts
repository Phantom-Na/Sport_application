import { db } from '../db/db'
import type { Food } from '../foods/types'
import { saveCustomFood } from '../foods/foodsRepo'
import { resetDb } from '../test/resetDb'
import type { Entry, SupplementIntake } from '../db/types'
import { saveSupplement, listSupplements, takeSupplement } from '../supplements/supplementsRepo'
import {
  addEntry,
  createMeal,
  dayTotals,
  dayTotalsOf,
  deleteEntry,
  deleteMeal,
  getExpenditure,
  listMealsWithEntries,
  setExpenditure,
  updateEntryGrams,
  updateMeal,
} from './journalRepo'

const oats: Food = { ref: 'ciqual:1', name: "Flocons d'avoine", per100: { kcal: 375, protein: 13, carbs: 60, fat: 7 }, source: 'ciqual' }
const whey: Food = { ref: 'ciqual:2', name: 'Whey', per100: { kcal: 400, protein: 80, carbs: 6, fat: 6 }, source: 'ciqual' }

beforeEach(resetDb)

test('repas triés par heure', async () => {
  await createMeal('2026-12-03', 'Dîner', '20:00')
  await createMeal('2026-12-03', 'Petit-déjeuner', '07:30')
  await createMeal('2026-12-03', 'Déjeuner', '12:45')
  await createMeal('2026-12-04', 'Autre jour', '06:00')
  expect((await listMealsWithEntries('2026-12-03')).map((m) => m.meal.time)).toEqual(['07:30', '12:45', '20:00'])
})

test('valeurs figées', async () => {
  const ref = await saveCustomFood({ name: 'Whey perso', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  const custom: Food = { ref, name: 'Whey perso', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 }, source: 'custom' }
  const mealId = await createMeal('2026-12-03', 'Collation', '10:30')
  await addEntry(mealId, custom, 30)
  await saveCustomFood({ id: ref.slice(7), name: 'Whey modifiée', per100: { kcal: 999, protein: 1, carbs: 1, fat: 1 } })
  const [{ entries }] = await listMealsWithEntries('2026-12-03')
  expect(entries[0].foodName).toBe('Whey perso')
  expect(entries[0].per100.kcal).toBe(380)
})

test('deleteMeal supprime ses lignes', async () => {
  const mealId = await createMeal('2026-12-03', 'Déjeuner', '12:00')
  await addEntry(mealId, oats, 80)
  await deleteMeal(mealId)
  expect(await db.entries.count()).toBe(0)
  expect(await db.meals.count()).toBe(0)
})

test('totaux du jour', async () => {
  const mealId = await createMeal('2026-12-03', 'Petit-déjeuner', '07:30')
  await addEntry(mealId, oats, 80)
  await addEntry(mealId, whey, 30)
  expect((await dayTotals('2026-12-03')).kcal).toBe(420)
})

test('modifier les grammes, supprimer une ligne, renommer un repas', async () => {
  const mealId = await createMeal('2026-12-03', 'Collation', '10:00')
  const id = await addEntry(mealId, oats, 80)
  await updateEntryGrams(id, 40)
  expect((await dayTotals('2026-12-03')).kcal).toBe(150)
  await updateMeal(mealId, { name: 'Goûter', time: '16:30' })
  expect((await db.meals.get(mealId))?.name).toBe('Goûter')
  await deleteEntry(id)
  expect((await dayTotals('2026-12-03')).kcal).toBe(0)
})

test('dépense du jour', async () => {
  expect(await getExpenditure('2026-12-03')).toBeNull()
  await setExpenditure('2026-12-03', 3050)
  expect(await getExpenditure('2026-12-03')).toBe(3050)
  await setExpenditure('2026-12-03', null)
  expect(await getExpenditure('2026-12-03')).toBeNull()
})

test('dayTotalsOf additionne lignes de repas et prises reliées', () => {
  const entry: Entry = { id: 'e', mealId: 'm', foodRef: 'ciqual:1', foodName: 'Riz', grams: 200, per100: { kcal: 130, protein: 2.5, carbs: 28, fat: 0.3 }, createdAt: 1 }
  const wheyIntake: SupplementIntake = { id: 'i1', date: '2026-12-11', supplementId: 's1', name: 'Whey', food: { foodName: 'Whey', grams: 30, per100: { kcal: 390, protein: 80, carbs: 6, fat: 5 } }, takenAt: 1 }
  const crea: SupplementIntake = { id: 'i2', date: '2026-12-11', supplementId: 's2', name: 'Créatine', takenAt: 2 }
  expect(dayTotalsOf([entry], [wheyIntake, crea])).toMatchObject({ kcal: 377, protein: 29, incomplete: false })
  expect(dayTotalsOf([], [crea])).toMatchObject({ kcal: 0, protein: 0, incomplete: false })
})

test('dayTotals compte les prises du jour', async () => {
  await saveSupplement({ name: 'Whey', food: { foodRef: 'custom:w', foodName: 'Whey', grams: 30, per100: { kcal: 390, protein: 80, carbs: 6, fat: 5 } } })
  await takeSupplement('2026-12-03', (await listSupplements())[0])
  expect((await dayTotals('2026-12-03')).kcal).toBe(117)
  expect((await dayTotals('2026-12-04')).kcal).toBe(0)
})
