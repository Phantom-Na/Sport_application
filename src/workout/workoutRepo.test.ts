import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addExercise, createSession, listSessions, removeExercise, renameSession, setRest, setRestBetween, setWeeklyGoal } from './programRepo'
import {
  abandonWorkout, currentWorkout, editSet, editWarmUp, finishWorkout, listFinished, markMove, moveToEnd, removeWarmUp, setUnavailable,
  skipMoves, startWorkout, validateSet, validateWarmUp,
} from './workoutRepo'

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

test('machine indisponible : les séries restantes ne sont plus dues, la séance est terminée', async () => {
  const id = await startWorkout(await template(), t(18))
  for (let i = 0; i < 3; i++) await validateSet(id, 0, { weight: 50, reps: 10 }, t(18, 10))
  await validateSet(id, 1, { weight: 20, reps: 10 }, t(18, 20))
  await setUnavailable(id, 1, 'dips', true)
  expect((await currentWorkout())?.exercises[1].unavailable).toBe(true)
  const done = await finishWorkout(id, t(19))
  expect(done.status).toBe('terminee')
  // La série faite avant que la machine soit prise reste notée.
  expect(done.exercises[1].sets).toHaveLength(1)
})

test('machine indisponible sur un exercice ne suffit pas : un autre exercice inachevé laisse la séance incomplète', async () => {
  const id = await startWorkout(await template(), t(18))
  await validateSet(id, 0, { weight: 50, reps: 10 }, t(18, 10))
  await setUnavailable(id, 1, 'dips', true)
  expect((await finishWorkout(id, t(19))).status).toBe('incomplete')
})

test('machine indisponible : se retire, vérifie la place de l’exercice, rien sur un exercice déjà fait', async () => {
  const id = await startWorkout(await template(), t(18))
  await setUnavailable(id, 1, 'bench', true)
  expect((await currentWorkout())?.exercises.map((e) => e.unavailable)).toEqual([undefined, undefined])
  await setUnavailable(id, 1, 'dips', true)
  await setUnavailable(id, 1, 'dips', false)
  // Retirée, la marque ne laisse pas de clé : la séance redevient incomplète tant que les séries manquent.
  expect((await currentWorkout())?.exercises[1]).not.toHaveProperty('unavailable')
  for (let i = 0; i < 3; i++) await validateSet(id, 0, { weight: 50, reps: 10 }, t(18, 10))
  await setUnavailable(id, 0, 'bench', true)
  expect((await currentWorkout())?.exercises[0]).not.toHaveProperty('unavailable')
  expect((await finishWorkout(id, t(19))).status).toBe('incomplete')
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

const move = (exerciseId: string, seconds = 30) => ({ exerciseId, name: exerciseId, seconds, images: [`exos/${exerciseId}-main.webp`] })

test('startWorkout copie échauffement et étirements ; sans eux, pas de clé', async () => {
  const s = await template()
  const withMoves = { ...s, warmUp: [move('high-knees')], stretches: [move('cat-cow')] }
  const id = await startWorkout(withMoves, t(18))
  expect(await db.workouts.get(id)).toMatchObject({ warmUp: [move('high-knees')], stretches: [move('cat-cow')] })
  await abandonWorkout(id)
  const id2 = await startWorkout(s, t(19))
  expect(await db.workouts.get(id2)).not.toHaveProperty('warmUp')
  expect(await db.workouts.get(id2)).not.toHaveProperty('stretches')
})

test('échauffements : ajout tant qu’aucune série, correction et retrait vérifiés par l’heure', async () => {
  const id = await startWorkout(await template(), t(18))
  await validateWarmUp(id, 0, 'bench', { weight: 40, reps: 10 }, t(18, 1))
  await validateWarmUp(id, 0, 'dips', { weight: 40, reps: 10 }, t(18, 2)) // pas à cette place : rien
  await validateWarmUp(id, 0, 'bench', { weight: 50, reps: 5 }, t(18, 3))
  await editWarmUp(id, 0, 0, t(18, 1).toISOString(), { weight: 42.5, reps: 10 })
  await removeWarmUp(id, 0, 1, t(18, 1).toISOString()) // pas la bonne heure : rien
  let ex = (await currentWorkout())!.exercises[0]
  expect(ex.warmUpSets).toEqual([{ weight: 42.5, reps: 10, at: t(18, 1).toISOString() }, { weight: 50, reps: 5, at: t(18, 3).toISOString() }])
  expect(ex.sets).toEqual([])
  await removeWarmUp(id, 0, 1, t(18, 3).toISOString())
  await validateSet(id, 0, { weight: 60, reps: 10 }, t(18, 5))
  await validateWarmUp(id, 0, 'bench', { weight: 40, reps: 10 }, t(18, 6)) // déjà une série : rien
  ex = (await currentWorkout())!.exercises[0]
  expect(ex.warmUpSets).toHaveLength(1)
})

test('mouvements : fait ou passé une fois, à sa place ; passer tout le reste', async () => {
  const s = await template()
  const id = await startWorkout({ ...s, warmUp: [move('a'), move('b'), move('c')] }, t(18))
  await markMove(id, 'warmUp', 0, 'a', 'passe', t(18, 1))
  await markMove(id, 'warmUp', 0, 'a', 'fait', t(18, 2)) // déjà passé : rien
  await markMove(id, 'warmUp', 0, 'b', 'passe', t(18, 2)) // pas à cette place : rien
  await markMove(id, 'warmUp', 1, 'b', 'fait', t(18, 3))
  await skipMoves(id, 'warmUp', t(18, 4))
  expect((await currentWorkout())!.warmUp).toEqual([
    { ...move('a'), status: 'passe', at: t(18, 1).toISOString() },
    { ...move('b'), status: 'fait', at: t(18, 3).toISOString() },
    { ...move('c'), status: 'passe', at: t(18, 4).toISOString() },
  ])
})
