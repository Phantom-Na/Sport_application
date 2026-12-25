import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addSwim, getSwimGoal, listSwims, setSwimGoal, stepSwimGoal, updateSwim } from './swimsRepo'

beforeEach(resetDb)

const input = { date: '2026-12-24', time: '12:15', meters: 1800, seconds: 2304 }

test('objectif : 3 km au départ, de 1 à 50, par pas de 1 puis de 5 au-delà de 10', async () => {
  expect(await getSwimGoal()).toBe(3)
  await setSwimGoal(90)
  expect(await getSwimGoal()).toBe(50)
  expect([stepSwimGoal(3, 1), stepSwimGoal(1, -1), stepSwimGoal(10, 1), stepSwimGoal(15, -1), stepSwimGoal(10, -1), stepSwimGoal(50, 1)]).toEqual([4, 1, 15, 10, 9, 50])
})

test('une séance garde l’objectif du jour où elle est notée, et son lieu', async () => {
  const id = await addSwim({ ...input, openWater: true })
  await setSwimGoal(6)
  await updateSwim(id, { ...input, meters: 2000 })
  expect(await listSwims()).toEqual([{ ...input, id, meters: 2000, weeklyGoalKm: 3 }])
  expect(await db.runs.count()).toBe(0)
})
