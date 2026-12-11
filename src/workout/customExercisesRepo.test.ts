import { db } from '../db/db'
import type { ProgramSession, Workout } from '../db/types'
import { resetDb } from '../test/resetDb'
import {
  NameTakenError,
  deleteConfirmText,
  deleteCustomExercise,
  listCustomExercises,
  saveCustomExercise,
} from './customExercisesRepo'

beforeEach(resetDb)

const session = (id: string, name: string, ids: string[], order = 0): ProgramSession => ({
  id,
  name,
  order,
  exercises: ids.map((exerciseId) => ({ exerciseId, name: exerciseId === 'bench' ? 'Développé couché' : 'A', sets: 3, mode: 'poids' })),
})

const done = (id: string, startedAt: string, exerciseId: string, name: string): Workout => ({
  id,
  templateId: 't',
  name: 'Jambes',
  startedAt,
  endedAt: startedAt,
  status: 'terminee',
  weeklyGoal: 3,
  exercises: [{ exerciseId, name, mode: 'poids', plannedSets: 1, sets: [{ weight: 100, reps: 10, at: startedAt }] }],
})

test('crée un exercice perso : id perso:, nom sans espaces autour, notes et groupe vides non gardés', async () => {
  const id = await saveCustomExercise({ name: '  Presse Technogym ', group: '', mode: 'poids', notes: ' ' })
  expect(id.startsWith('perso:')).toBe(true)
  expect(await db.customExercises.get(id)).toEqual({ id, name: 'Presse Technogym', mode: 'poids' })
})

test('garde le groupe et les notes, coupés à 60 et 300 caractères', async () => {
  const id = await saveCustomExercise({ name: 'x'.repeat(70), group: 'quadriceps', mode: 'duree', notes: ` ${'n'.repeat(310)} ` })
  const row = await db.customExercises.get(id)
  expect(row?.name).toHaveLength(60)
  expect(row?.notes).toHaveLength(300)
  expect(row?.group).toBe('quadriceps')
})

test('liste par nom', async () => {
  await saveCustomExercise({ name: 'Rameur', mode: 'duree' })
  await saveCustomExercise({ name: 'Abducteurs machine', mode: 'poids' })
  expect((await listCustomExercises()).map((e) => e.name)).toEqual(['Abducteurs machine', 'Rameur'])
})

test('refuse un doublon sans accents ni majuscules', async () => {
  const id = await saveCustomExercise({ name: 'Presse à cuisses', mode: 'poids' })
  const error = await saveCustomExercise({ name: 'presse a cuisses ', mode: 'poids' }).catch((e: unknown) => e)
  expect(error).toBeInstanceOf(NameTakenError)
  expect((error as NameTakenError).existing.name).toBe('Presse à cuisses')
  await expect(saveCustomExercise({ id, name: 'Presse à cuisses', mode: 'reps' })).resolves.toBe(id)
  expect(await db.customExercises.count()).toBe(1)
})

test('renommer met à jour Mon programme, pas les séances passées', async () => {
  const id = await saveCustomExercise({ name: 'A', mode: 'poids' })
  await db.programSessions.add(session('s1', 'Jambes', [id, 'bench']))
  await db.workouts.add(done('w1', '2026-12-01T10:00:00.000Z', id, 'A'))
  await saveCustomExercise({ id, name: 'B', mode: 'poids' })
  expect((await db.programSessions.get('s1'))?.exercises.map((e) => e.name)).toEqual(['B', 'Développé couché'])
  expect((await db.workouts.get('w1'))?.exercises[0].name).toBe('A')
})

test('supprimer retire l’exercice de toutes les séances, en garde l’historique', async () => {
  const id = await saveCustomExercise({ name: 'Presse', mode: 'poids' })
  await db.programSessions.bulkAdd([session('s1', 'Haut', [id, 'bench'], 0), session('s2', 'Jambes', [id], 1)])
  const w = done('w1', '2026-12-01T10:00:00.000Z', id, 'Presse')
  await db.workouts.add(w)
  await deleteCustomExercise(id)
  expect((await db.programSessions.get('s1'))?.exercises.map((e) => e.exerciseId)).toEqual(['bench'])
  expect((await db.programSessions.get('s2'))?.exercises).toEqual([])
  expect(await db.workouts.get('w1')).toEqual(w)
  expect(await db.customExercises.get(id)).toBeUndefined()
})

test('recréer un exercice supprimé reprend son identifiant', async () => {
  await db.workouts.bulkAdd([
    done('w1', '2026-12-01T10:00:00.000Z', 'perso:old1', 'Presse'),
    done('w2', '2026-12-05T10:00:00.000Z', 'perso:old2', 'presse'),
  ])
  expect(await saveCustomExercise({ name: 'Presse', mode: 'poids' })).toBe('perso:old2')
})

test('un identifiant encore utilisé sous un autre nom n’est pas repris', async () => {
  await db.customExercises.add({ id: 'perso:old2', name: 'Fentes', mode: 'poids' })
  await db.workouts.add(done('w2', '2026-12-05T10:00:00.000Z', 'perso:old2', 'Presse'))
  const id = await saveCustomExercise({ name: 'Presse', mode: 'poids' })
  expect(id).not.toBe('perso:old2')
  expect(id.startsWith('perso:')).toBe(true)
})

test('texte de confirmation', () => {
  const id = 'perso:p'
  expect(deleteConfirmText('Presse', [], id)).toBe('Supprimer « Presse » ? Tes séances passées et ta progression ne changent pas.')
  expect(deleteConfirmText('Presse', [session('s0', 'Bras', ['bench'])], id)).toBe(
    'Supprimer « Presse » ? Tes séances passées et ta progression ne changent pas.',
  )
  expect(deleteConfirmText('Presse', [session('s1', 'Jambes', [id]), session('s2', 'Haut', [id, 'bench'])], id)).toBe(
    'Supprimer « Presse » ? Il sera retiré de Mon programme. « Jambes » n\'aura plus aucun exercice. Tes séances passées et ta progression ne changent pas.',
  )
})
