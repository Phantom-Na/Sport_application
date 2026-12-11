import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addExercise, createSession, listSessions, removeExercise, renameSession, setRest, setRestBetween, setWeeklyGoal } from './programRepo'
import { abandonWorkout, currentWorkout, editSet, finishWorkout, listFinished, moveToEnd, startWorkout, validateSet } from './workoutRepo'

beforeEach(resetDb)

const t = (h: number, m = 0) => new Date(2026, 11, 8, h, m)

async function template() {
  const id = await createSession('Pecs / Triceps')
  await addExercise(id, { exerciseId: 'bench', name: 'Développé couché', category: 'strength' })
  await addExercise(id, { exerciseId: 'dips', name: 'Dips', category: 'strength' })
  return (await listSessions())[0]
}

test('startWorkout copie nom, exercices et objectif courant, puis refuse une 2e séance', async () => {
  await setWeeklyGoal(4)
  const s = await template()
  const id = await startWorkout(s, t(18))
  expect(await currentWorkout()).toEqual({
    id, templateId: s.id, name: 'Pecs / Triceps', startedAt: t(18).toISOString(), status: 'en-cours', weeklyGoal: 4,
    exercises: [
      { exerciseId: 'bench', name: 'Développé couché', mode: 'poids', plannedSets: 3, sets: [] },
      { exerciseId: 'dips', name: 'Dips', mode: 'poids', plannedSets: 3, sets: [] },
    ],
  })
  await expect(startWorkout(s, t(19))).rejects.toThrow()
  expect(await db.workouts.count()).toBe(1)
})

test('startWorkout copie aussi les temps de repos, figés comme le reste', async () => {
  const s = await template()
  await setRest(s.id, 0, 150)
  await setRestBetween(s.id, 60)
  const id = await startWorkout((await listSessions())[0], t(18))
  await setRest(s.id, 0, 30)
  const w = await db.workouts.get(id)
  expect(w?.exercises.map((e) => e.rest)).toEqual([150, undefined])
  expect(w?.restBetween).toBe(60)
})

test('modifier le modèle après le départ ne change pas la séance', async () => {
  const s = await template()
  await startWorkout(s, t(18))
  await renameSession(s.id, 'Autre')
  await removeExercise(s.id, 0, 'bench')
  const w = await currentWorkout()
  expect(w?.name).toBe('Pecs / Triceps')
  expect(w?.exercises.map((e) => e.exerciseId)).toEqual(['bench', 'dips'])
})

test('séries validées relues après fermeture/réouverture de la base', async () => {
  const id = await startWorkout(await template(), t(18))
  await validateSet(id, 0, { weight: 60, reps: 10 }, t(18, 5))
  await validateSet(id, 0, { weight: 60, reps: 9 }, t(18, 8))
  db.close()
  await db.open()
  const w = await currentWorkout()
  expect(w?.exercises[0].sets).toEqual([
    { weight: 60, reps: 10, at: t(18, 5).toISOString() },
    { weight: 60, reps: 9, at: t(18, 8).toISOString() },
  ])
})

test('corriger une série garde son heure', async () => {
  const id = await startWorkout(await template(), t(18))
  await validateSet(id, 0, { weight: 60, reps: 10 }, t(18, 5))
  await editSet(id, 0, 0, { weight: 62.5, reps: 8 })
  expect((await currentWorkout())?.exercises[0].sets).toEqual([{ weight: 62.5, reps: 8, at: t(18, 5).toISOString() }])
})

test('« Plus tard » envoie l’exercice en fin de séance', async () => {
  const id = await startWorkout(await template(), t(18))
  await moveToEnd(id, 0, 'bench')
  expect((await currentWorkout())?.exercises.map((e) => e.exerciseId)).toEqual(['dips', 'bench'])
})

test('fin : terminée si chaque exercice a ses séries (séries en plus permises), sinon incomplète', async () => {
  const s = await template()
  const id = await startWorkout(s, t(18))
  for (const ex of [0, 1]) for (let i = 0; i < 3; i++) await validateSet(id, ex, { weight: 50, reps: 10 }, t(18, 10))
  await validateSet(id, 1, { weight: 50, reps: 8 }, t(18, 20))
  const done = await finishWorkout(id, t(19))
  expect(done).toMatchObject({ status: 'terminee', endedAt: t(19).toISOString() })
  expect(done.exercises[1].sets).toHaveLength(4)
  expect(await currentWorkout()).toBeUndefined()

  const id2 = await startWorkout(s, t(20))
  await validateSet(id2, 0, { weight: 50, reps: 10 }, t(20, 5))
  expect((await finishWorkout(id2, t(20, 30))).status).toBe('incomplete')
  expect((await listFinished()).map((w) => w.status)).toEqual(['terminee', 'incomplete'])
})

test('abandonner supprime la séance en cours seulement', async () => {
  const s = await template()
  const id = await startWorkout(s, t(18))
  await finishWorkout(id, t(19))
  const id2 = await startWorkout(s, t(20))
  await abandonWorkout(id2)
  await abandonWorkout(id)
  expect(await currentWorkout()).toBeUndefined()
  expect((await listFinished()).map((w) => w.id)).toEqual([id])
})

test('aucune série ne s’ajoute à une séance finie', async () => {
  const id = await startWorkout(await template(), t(18))
  await finishWorkout(id, t(19))
  await expect(validateSet(id, 0, { weight: 50, reps: 10 }, t(19, 5))).rejects.toThrow()
})

test('« Plus tard » vérifie que l’exercice visé est toujours à cette place', async () => {
  const id = await startWorkout(await template(), t(18))
  await moveToEnd(id, 0, 'bench')
  await moveToEnd(id, 0, 'bench')
  expect((await currentWorkout())?.exercises.map((e) => e.exerciseId)).toEqual(['dips', 'bench'])
})

test('une séance-modèle enregistrée avec un exercice en double ne le fait faire qu’une fois', async () => {
  const s = await template()
  const twice = { ...s, exercises: [...s.exercises, s.exercises[0]] }
  await startWorkout(twice, t(18))
  expect((await currentWorkout())?.exercises.map((e) => e.exerciseId)).toEqual(['bench', 'dips'])
})
