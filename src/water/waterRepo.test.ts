import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addWater, fmtLiters, getWaterMl, waterTargetMl, WATER_MAX_ML } from './waterRepo'

beforeEach(resetDb)

test('trois ajouts simultanés : aucun perdu', async () => {
  await Promise.all([addWater('2026-12-13', 250), addWater('2026-12-13', 250), addWater('2026-12-13', 500)])
  expect(await getWaterMl('2026-12-13')).toBe(1000)
})

test('bornes 0 et 20 L', async () => {
  await addWater('2026-12-13', 100)
  expect(await addWater('2026-12-13', -250)).toBe(0)
  expect(await getWaterMl('2026-12-13')).toBe(0)
  expect(await addWater('2026-12-13', 25000)).toBe(WATER_MAX_ML)
  expect(WATER_MAX_ML).toBe(20000)
})

test('chaque jour a son eau', async () => {
  await addWater('2026-12-13', 500)
  expect(await getWaterMl('2026-12-12')).toBe(0)
  expect(await db.water.get('2026-12-13')).toEqual({ date: '2026-12-13', ml: 500 })
})

test.each([
  [undefined, undefined, 2500],
  [undefined, 74, 2600],
  [3000, 74, 3000],
  [undefined, 71.4, 2500],
])('cible : saisie %s, pesée %s kg → %s ml', (manual, kg, ml) => expect(waterTargetMl(manual, kg)).toBe(ml))

test.each([
  [0, '0'],
  [250, '0,25'],
  [1250, '1,25'],
  [2600, '2,6'],
  [3000, '3'],
])('fmtLiters(%s) → %s', (ml, text) => expect(fmtLiters(ml)).toBe(text))
