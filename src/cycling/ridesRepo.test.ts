import { db } from '../db/db'
import { addRun, getRunGoal } from '../running/runsRepo'
import { resetDb } from '../test/resetDb'
import { addRide, deleteRide, getRideGoal, listRides, setRideGoal, stepRideGoal, updateRide } from './ridesRepo'

beforeEach(resetDb)

const RIDE = { date: '2026-12-24', time: '14:00', meters: 42500, seconds: 6510, climb: 520 }

test('une sortie garde son dénivelé et une copie de l’objectif ; les courses n’en savent rien', async () => {
  const id = await addRide(RIDE)
  await setRideGoal(80)
  const next = await addRide({ ...RIDE, date: '2026-12-25' })
  expect(await db.rides.get(id)).toEqual({ ...RIDE, id, weeklyGoalKm: 50 })
  expect((await db.rides.get(next))!.weeklyGoalKm).toBe(80)
  expect(await db.runs.count()).toBe(0)
  expect(await getRunGoal()).toBe(10)
  await addRun({ date: '2026-12-24', time: '17:10', meters: 8000, seconds: 2592 })
  expect(await listRides()).toHaveLength(2)
})

test('corriger une sortie enlève un dénivelé retiré ; supprimée, elle ne revient pas', async () => {
  const id = await addRide(RIDE)
  const { climb: _, ...flat } = RIDE
  await updateRide(id, flat)
  expect(await db.rides.get(id)).toEqual({ ...flat, id, weeklyGoalKm: 50 })
  await deleteRide(id)
  await updateRide(id, RIDE)
  expect(await listRides()).toEqual([])
})

test('objectif : 50 km par semaine au départ, borné de 5 à 500', async () => {
  expect(await getRideGoal()).toBe(50)
  await setRideGoal(900)
  expect(await getRideGoal()).toBe(500)
  await setRideGoal(0)
  expect(await getRideGoal()).toBe(5)
})

test.each([
  [50, 1, 55],
  [95, 1, 100],
  [100, 1, 110],
  [110, -1, 100],
  [100, -1, 95],
  [5, -1, 5],
  [500, 1, 500],
] as const)('objectif : de %i, un pas de %i mène à %i', (from, dir, to) => expect(stepRideGoal(from, dir)).toBe(to))
