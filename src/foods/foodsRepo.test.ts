import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import {
  CiqualUnavailableError,
  addPortion,
  attachBarcode,
  deleteCustomFood,
  findCustomFoodByBarcode,
  listCustomFoods,
  listCustomFoodsWithoutBarcode,
  listFavorites,
  listPortions,
  loadCiqual,
  recentFoodRefs,
  removeBarcode,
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

test('rowToFood : 17 colonnes → nouvelles valeurs ; 6 colonnes → 4 valeurs seulement', () => {
  expect(rowToFood([1, 'A', 100, 1, 2, 3, 4, 5, 0.1, 10, 1, 20, 300, 1.5, 0.2, 6, 0.3]).per100).toStrictEqual({
    kcal: 100,
    protein: 1,
    carbs: 2,
    fat: 3,
    fiber: 4,
    sugars: 5,
    salt: 0.1,
    micros: { calcium: 10, iron: 1, magnesium: 20, potassium: 300, zinc: 1.5, vitD: 0.2, vitC: 6, vitB12: 0.3 },
  })
  expect(rowToFood([1, 'A', 100, 1, 2, 3]).per100).toStrictEqual({ kcal: 100, protein: 1, carbs: 2, fat: 3 })
  expect(rowToFood([1, 'A', 100, 1, 2, 3, null, null, null, null, null, null, null, null, null, null, null]).per100.micros?.iron).toBeNull()
})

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

describe('code-barres des aliments perso', () => {
  const V = { kcal: 63, protein: 11, carbs: 4, fat: 0.2 }
  const idOf = (ref: string) => ref.slice('custom:'.length)

  test('modifier un aliment garde son code', async () => {
    const id = idOf(await saveCustomFood({ name: 'Skyr', per100: V, barcode: '3017620422003' }))
    await saveCustomFood({ id, name: 'Skyr nature', per100: { ...V, kcal: 64 } })
    expect(await db.customFoods.get(id)).toEqual({ id, name: 'Skyr nature', per100: { ...V, kcal: 64 }, barcode: '3017620422003' })
  })

  test('un code donné à un aliment quitte l’autre', async () => {
    const a = idOf(await saveCustomFood({ name: 'A', per100: V, barcode: '3017620422003' }))
    const b = idOf(await saveCustomFood({ name: 'B', per100: V, barcode: '3017620422003' }))
    expect((await db.customFoods.get(a))?.barcode).toBeUndefined()
    expect((await db.customFoods.get(b))?.barcode).toBe('3017620422003')
    await attachBarcode(a, '3017620422003')
    expect((await db.customFoods.get(a))?.barcode).toBe('3017620422003')
    expect((await db.customFoods.get(b))?.barcode).toBeUndefined()
    expect(await db.customFoods.count()).toBe(2)
  })

  test('retrouver un aliment par son code, retirer le code', async () => {
    const id = idOf(await saveCustomFood({ name: 'Skyr', per100: V, barcode: '3017620422003' }))
    expect((await findCustomFoodByBarcode('3017620422003'))?.id).toBe(id)
    expect(await findCustomFoodByBarcode('96385074')).toBeUndefined()
    await removeBarcode(id)
    expect(await db.customFoods.get(id)).toEqual({ id, name: 'Skyr', per100: V })
    expect(await findCustomFoodByBarcode('3017620422003')).toBeUndefined()
  })

  test('aliments sans code, par ordre alphabétique', async () => {
    await saveCustomFood({ name: 'Whey', per100: V })
    await saveCustomFood({ name: 'Barre', per100: V, barcode: '96385074' })
    await saveCustomFood({ name: 'Éclair', per100: V })
    await saveCustomFood({ name: 'avoine', per100: V })
    expect((await listCustomFoodsWithoutBarcode()).map((f) => f.name)).toEqual(['avoine', 'Éclair', 'Whey'])
  })

  test("listCustomFoodsWithoutBarcode n'offre pas les recettes", async () => {
    await saveCustomFood({ name: 'Whey', per100: V })
    await db.customFoods.put({ id: 'r1', name: 'Bolo', per100: V, recipe: { items: [] } })
    expect((await listCustomFoodsWithoutBarcode()).map((f) => f.name)).toEqual(['Whey'])
  })
})
