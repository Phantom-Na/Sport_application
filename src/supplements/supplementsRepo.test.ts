import type { SupplementFood } from '../db/types'
import { resetDb } from '../test/resetDb'
import {
  deleteSupplement,
  intakeId,
  listIntakes,
  listSupplements,
  moveSupplement,
  saveSupplement,
  takeSupplement,
  untakeSupplement,
} from './supplementsRepo'

beforeEach(resetDb)

const whey: SupplementFood = { foodRef: 'custom:w', foodName: 'Whey (Marque)', grams: 30, per100: { kcal: 390, protein: 80, carbs: 6, fat: 5 } }

test('ajout en fin de liste, ordre, déplacements', async () => {
  const a = await saveSupplement({ name: ' Créatine ', dose: '5 g' })
  const b = await saveSupplement({ name: 'Whey', dose: ' ', food: whey })
  expect((await listSupplements()).map((s) => [s.name, s.dose, s.order])).toEqual([
    ['Créatine', '5 g', 0],
    ['Whey', undefined, 1],
  ])
  await moveSupplement(b, -1)
  expect((await listSupplements()).map((s) => s.id)).toEqual([b, a])
  await moveSupplement(b, -1)
  expect((await listSupplements()).map((s) => s.id)).toEqual([b, a])
  await moveSupplement(a, 1)
  expect((await listSupplements()).map((s) => s.id)).toEqual([b, a])
})

test('un complément modifié garde sa place', async () => {
  const a = await saveSupplement({ name: 'Créatine' })
  await saveSupplement({ name: 'Whey' })
  await saveSupplement({ id: a, name: 'Créatine monohydrate', dose: '5 g' })
  expect((await listSupplements()).map((s) => s.name)).toEqual(['Créatine monohydrate', 'Whey'])
})

test('une seule prise par jour, même en double toucher', async () => {
  await saveSupplement({ name: 'Whey', food: whey })
  const [s] = await listSupplements()
  await Promise.all([takeSupplement('2026-12-11', s), takeSupplement('2026-12-11', s)])
  const intakes = await listIntakes('2026-12-11')
  expect(intakes).toHaveLength(1)
  expect(intakes[0]).toMatchObject({ id: intakeId('2026-12-11', s.id), supplementId: s.id, name: 'Whey', food: { foodName: 'Whey (Marque)', grams: 30 } })
  expect(intakes[0].food).not.toHaveProperty('foodRef')
  expect(await listIntakes('2026-12-12')).toEqual([])
  await untakeSupplement('2026-12-11', s.id)
  expect(await listIntakes('2026-12-11')).toEqual([])
})

test('modifier ou supprimer un complément ne change pas ses prises', async () => {
  const id = await saveSupplement({ name: 'Whey', dose: '1 shaker', food: whey })
  await takeSupplement('2026-12-10', (await listSupplements())[0])
  await saveSupplement({ id, name: 'Whey isolat', food: { ...whey, grams: 50 } })
  expect((await listIntakes('2026-12-10'))[0]).toMatchObject({ name: 'Whey', dose: '1 shaker', food: { grams: 30 } })
  await deleteSupplement(id)
  expect(await listSupplements()).toEqual([])
  expect(await listIntakes('2026-12-10')).toHaveLength(1)
})

test('modifier sans aliment retire le champ food', async () => {
  const id = await saveSupplement({ name: 'Whey', food: whey })
  await saveSupplement({ id, name: 'Whey' })
  expect((await listSupplements())[0]).not.toHaveProperty('food')
})
