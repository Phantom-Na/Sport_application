import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import {
  addExercise, addMove, createSession, deleteSession, getWeeklyGoal, listSessions, moveExercise, moveSession,
  removeExercise, removeMove, renameSession, setMode, setMoveSeconds, setRest, setRestBetween, setSets, setWeeklyGoal,
  shiftMove,
} from './programRepo'

beforeEach(resetDb)

const bench = { exerciseId: 'bench', name: 'Développé couché', category: 'strength' }
const names = async () => (await listSessions()).map((s) => s.name)

test('les séances se créent en fin de cycle, se renomment et se déplacent', async () => {
  const a = await createSession('Pecs / Triceps')
  const b = await createSession('  Dos / Biceps ')
  const c = await createSession('Jambes')
  expect(await names()).toEqual(['Pecs / Triceps', 'Dos / Biceps', 'Jambes'])
  await moveSession(c, -1)
  expect(await names()).toEqual(['Pecs / Triceps', 'Jambes', 'Dos / Biceps'])
  await moveSession(a, -1)
  await moveSession(b, 1)
  expect(await names()).toEqual(['Pecs / Triceps', 'Jambes', 'Dos / Biceps'])
  await renameSession(b, ' Dos ')
  await deleteSession(a)
  expect(await names()).toEqual(['Jambes', 'Dos'])
  expect((await listSessions()).map((s) => s.order)).toEqual([0, 1])
  expect((await listSessions())[0].exercises).toEqual([])
})

test('addExercise avec un mode le garde', async () => {
  const id = await createSession('A')
  await addExercise(id, { exerciseId: 'perso:x', name: 'X', mode: 'duree' })
  expect((await listSessions())[0].exercises).toEqual([{ exerciseId: 'perso:x', name: 'X', sets: 3, mode: 'duree' }])
})

test('un exercice ajouté a 3 séries et un mode selon sa catégorie', async () => {
  const id = await createSession('A')
  await addExercise(id, bench)
  await addExercise(id, { exerciseId: 'hamstring-stretch', name: 'Étirement', category: 'stretching' })
  await addExercise(id, { exerciseId: 'rowing', name: 'Rameur', category: 'cardio' })
  const [s] = await listSessions()
  expect(s.exercises).toEqual([
    { exerciseId: 'bench', name: 'Développé couché', sets: 3, mode: 'poids' },
    { exerciseId: 'hamstring-stretch', name: 'Étirement', sets: 3, mode: 'duree' },
    { exerciseId: 'rowing', name: 'Rameur', sets: 3, mode: 'duree' },
  ])
})

test('exercices : déplacer, retirer, séries bornées de 1 à 10, changer de mode', async () => {
  const id = await createSession('A')
  await addExercise(id, bench)
  await addExercise(id, { ...bench, exerciseId: 'dips', name: 'Dips' })
  await moveExercise(id, 1, -1, 'dips')
  await moveExercise(id, 0, -1, 'dips')
  expect((await listSessions())[0].exercises.map((e) => e.exerciseId)).toEqual(['dips', 'bench'])
  await setSets(id, 0, 12)
  await setSets(id, 1, 0)
  await setMode(id, 0, 'reps')
  let ex = (await listSessions())[0].exercises
  expect(ex.map((e) => [e.sets, e.mode])).toEqual([[10, 'reps'], [1, 'poids']])
  await removeExercise(id, 0, 'dips')
  ex = (await listSessions())[0].exercises
  expect(ex.map((e) => e.exerciseId)).toEqual(['bench'])
})

test('repos : par pas de 15 s, de 0 à 5 min, par exercice et pour la séance', async () => {
  const id = await createSession('A')
  await addExercise(id, bench)
  const rest = async () => (await listSessions())[0].exercises[0].rest
  await setRest(id, 0, 140)
  expect(await rest()).toBe(135)
  await setRest(id, 0, 400)
  expect(await rest()).toBe(300)
  await setRest(id, 0, -5)
  expect(await rest()).toBe(0)
  await setRestBetween(id, 50)
  expect((await listSessions())[0].restBetween).toBe(45)
  await setRestBetween(id, 999)
  expect((await listSessions())[0].restBetween).toBe(300)
})

test('objectif de la semaine : 3 par défaut, borné de 1 à 7, dans la base', async () => {
  expect(await getWeeklyGoal()).toBe(3)
  await setWeeklyGoal(9)
  expect(await getWeeklyGoal()).toBe(7)
  await setWeeklyGoal(0)
  expect(await getWeeklyGoal()).toBe(1)
  await setWeeklyGoal(4)
  expect(await db.programSettings.get('weeklyGoal')).toEqual({ key: 'weeklyGoal', value: 4 })
})

test('retirer ou déplacer vérifie que l’exercice visé est toujours à cette place', async () => {
  const id = await createSession('A')
  for (const exerciseId of ['a', 'b', 'c']) await addExercise(id, { ...bench, exerciseId })
  await removeExercise(id, 0, 'a')
  await removeExercise(id, 0, 'a')
  expect((await listSessions())[0].exercises.map((e) => e.exerciseId)).toEqual(['b', 'c'])
  await moveExercise(id, 0, 1, 'b')
  await moveExercise(id, 0, 1, 'b')
  expect((await listSessions())[0].exercises.map((e) => e.exerciseId)).toEqual(['c', 'b'])
})

test('un exercice déjà dans la séance n’est pas ajouté une deuxième fois', async () => {
  const id = await createSession('A')
  await addExercise(id, bench)
  await addExercise(id, bench)
  expect((await listSessions())[0].exercises).toHaveLength(1)
})

const move = (exerciseId: string, seconds = 30) => ({ exerciseId, name: exerciseId, seconds, images: [`exos/${exerciseId}-main.webp`] })

test('mouvements : ajout sans doublon par partie, déplacer, retirer avec vérification, durée bornée', async () => {
  const id = await createSession('Pecs')
  await addMove(id, 'warmUp', move('a'))
  await addMove(id, 'warmUp', move('b'))
  await addMove(id, 'warmUp', move('a'))
  await addMove(id, 'stretches', move('a'))
  let s = (await listSessions())[0]
  expect(s.warmUp?.map((m) => m.exerciseId)).toEqual(['a', 'b'])
  expect(s.stretches?.map((m) => m.exerciseId)).toEqual(['a'])
  await shiftMove(id, 'warmUp', 0, 1, 'a')
  await shiftMove(id, 'warmUp', 0, 1, 'a') // plus à cette place : rien
  await setMoveSeconds(id, 'warmUp', 0, 5)
  await setMoveSeconds(id, 'warmUp', 1, 2000)
  s = (await listSessions())[0]
  expect(s.warmUp).toEqual([{ ...move('b'), seconds: 15 }, { ...move('a'), seconds: 900 }])
  await removeMove(id, 'warmUp', 0, 'a') // pas à cette place : rien
  await removeMove(id, 'warmUp', 1, 'a')
  expect((await listSessions())[0].warmUp?.map((m) => m.exerciseId)).toEqual(['b'])
})
