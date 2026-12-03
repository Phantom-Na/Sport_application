import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import {
  CiqualUnavailableError,
  addPortion,
  deleteCustomFood,
  listCustomFoods,
  listFavorites,
  listPortions,
  loadCiqual,
  recentFoodRefs,
  resetCiqualCache,
  rowToFood,
  saveCustomFood,
  toggleFavorite,
} from './foodsRepo'

beforeEach(async () => {
  await resetDb()
  resetCiqualCache()
  vi.unstubAllGlobals()
})

test('aliment perso : création puis liste', async () => {
  const ref = await saveCustomFood({ name: 'Whey vanille', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  const list = await listCustomFoods()
  expect(list).toEqual([{ ref, name: 'Whey vanille', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 }, source: 'custom' }])
  expect(ref).toMatch(/^custom:/)
})

test('aliment perso : modification avec id', async () => {
  const ref = await saveCustomFood({ name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  const id = ref.slice('custom:'.length)
  await saveCustomFood({ id, name: 'Whey chocolat', per100: { kcal: 390, protein: 75, carbs: 8, fat: 6 } })
  const list = await listCustomFoods()
  expect(list).toHaveLength(1)
  expect(list[0].name).toBe('Whey chocolat')
  await deleteCustomFood(id)
  expect(await listCustomFoods()).toEqual([])
})

test('favoris : bascule', async () => {
  expect(await toggleFavorite('ciqual:1')).toBe(true)
  expect((await listFavorites()).has('ciqual:1')).toBe(true)
  expect(await toggleFavorite('ciqual:1')).toBe(false)
  expect((await listFavorites()).has('ciqual:1')).toBe(false)
})

test('portions par aliment', async () => {
  await addPortion('custom:w', '1 dose', 30)
  await addPortion('ciqual:2', '1 œuf', 60)
  expect((await listPortions('custom:w')).map((p) => [p.name, p.grams])).toEqual([['1 dose', 30]])
})

test('récents : distincts, du plus récent au plus ancien', async () => {
  const e = (id: string, foodRef: 'ciqual:1' | 'ciqual:2', createdAt: number) => ({
    id,
    mealId: 'm',
    foodRef,
    foodName: 'x',
    grams: 10,
    per100: { kcal: 1, protein: 1, carbs: 1, fat: 1 },
    createdAt,
  })
  await db.entries.bulkAdd([e('1', 'ciqual:1', 1), e('2', 'ciqual:2', 2), e('3', 'ciqual:1', 3)])
  expect(await recentFoodRefs()).toEqual(['ciqual:1', 'ciqual:2'])
})

test('rowToFood', () =>
  expect(rowToFood([9811, 'Pâtes', 157, 5.51, null, 0])).toEqual({
    ref: 'ciqual:9811',
    name: 'Pâtes',
    per100: { kcal: 157, protein: 5.51, carbs: null, fat: 0 },
    source: 'ciqual',
  }))

test('loadCiqual en échec → CiqualUnavailableError', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
  await expect(loadCiqual()).rejects.toBeInstanceOf(CiqualUnavailableError)
})

test('loadCiqual réussi et mémorisé', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ version: '2020', foods: [] }) })
  vi.stubGlobal('fetch', fetchMock)
  expect((await loadCiqual()).version).toBe('2020')
  await loadCiqual()
  expect(fetchMock).toHaveBeenCalledTimes(1)
})
