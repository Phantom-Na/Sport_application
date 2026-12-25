import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addFootball, getFootballGoal, listFootball, setFootballGoal, stepFootballGoal, updateFootball } from './footballRepo'

beforeEach(resetDb)

const training = { date: '2026-12-24', time: '18:00', minutes: 75 }
const game = { ...training, minutes: 90, match: { us: 3, them: 1, goals: 1, assists: 0 } }

test('objectif : 2 séances au départ, de 1 à 7', async () => {
  expect(await getFootballGoal()).toBe(2)
  await setFootballGoal(12)
  expect(await getFootballGoal()).toBe(7)
  expect([stepFootballGoal(2, 1), stepFootballGoal(1, -1), stepFootballGoal(7, 1), stepFootballGoal(7, -1)]).toEqual([3, 1, 7, 6])
  expect(await db.programSettings.get('weeklyGoal')).toBeUndefined()
})

test('un match changé en entraînement perd son score et garde l’objectif du jour où il a été noté', async () => {
  const id = await addFootball(game)
  expect(await listFootball()).toEqual([{ ...game, id, weeklyGoal: 2 }])
  await setFootballGoal(4)
  await updateFootball(id, training)
  expect(await listFootball()).toEqual([{ ...training, id, weeklyGoal: 2 }])
})
