import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addRun, deleteRun, getRunGoal, listRuns, setRunGoal, stepRunGoal, updateRun } from './runsRepo'

beforeEach(resetDb)

const RUN = { date: '2026-12-24', time: '17:10', meters: 8000, seconds: 2592 }

test('une course garde une copie de l’objectif de la semaine au moment où on la note', async () => {
  const first = await addRun(RUN)
  await setRunGoal(15)
  const second = await addRun({ ...RUN, date: '2026-12-25', feeling: 'dur' })
  expect(await db.runs.get(first)).toEqual({ ...RUN, id: first, weeklyGoalKm: 10 })
  expect(await db.runs.get(second)).toEqual({ ...RUN, date: '2026-12-25', feeling: 'dur', id: second, weeklyGoalKm: 15 })
  expect((await listRuns()).map((r) => r.id).sort()).toEqual([first, second].sort())
})

test('corriger une course garde son objectif et enlève un ressenti retiré', async () => {
  const id = await addRun({ ...RUN, feeling: 'facile' })
  await setRunGoal(30)
  await updateRun(id, { ...RUN, meters: 8200 })
  expect(await db.runs.get(id)).toEqual({ ...RUN, id, meters: 8200, weeklyGoalKm: 10 })
})

test('corriger une course déjà supprimée ne la recrée pas', async () => {
  const id = await addRun(RUN)
  await deleteRun(id)
  await updateRun(id, RUN)
  expect(await listRuns()).toEqual([])
})

test('objectif : 10 km par semaine au départ, borné de 1 à 150', async () => {
  expect(await getRunGoal()).toBe(10)
  await setRunGoal(400)
  expect(await getRunGoal()).toBe(150)
  await setRunGoal(0)
  expect(await getRunGoal()).toBe(1)
})

test.each([
  [10, 1, 11],
  [19, 1, 20],
  [20, 1, 25],
  [25, -1, 20],
  [20, -1, 19],
  [1, -1, 1],
  [150, 1, 150],
] as const)('objectif : de %i, un pas de %i mène à %i', (from, dir, to) => expect(stepRunGoal(from, dir)).toBe(to))
