import Dexie from 'dexie'
import { DATA_TABLES, db, ensureFirstUse, requestPersistentStorage } from './db'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

test('ensureFirstUse écrit la date une seule fois', async () => {
  await ensureFirstUse(new Date('2026-12-03T10:00:00Z'))
  await ensureFirstUse(new Date('2026-12-10T10:00:00Z'))
  expect((await db.meta.get('firstUseAt'))?.value).toBe('2026-12-03T10:00:00.000Z')
})

test('DATA_TABLES exclut meta', () => expect(DATA_TABLES.map((t) => t.name)).not.toContain('meta'))

test('requestPersistentStorage renvoie false si l’API manque', async () =>
  expect(await requestPersistentStorage()).toBe(false))

test('DATA_TABLES contient les tables des compléments', () =>
  expect(DATA_TABLES.map((t) => t.name)).toEqual(expect.arrayContaining(['supplements', 'supplementIntakes'])))

test('DATA_TABLES contient les tables du programme', () =>
  expect(DATA_TABLES.map((t) => t.name)).toEqual(expect.arrayContaining(['programSessions', 'workouts', 'programSettings'])))

test('une base v1 existante passe en v2 sans perdre ses repas', async () => {
  db.close()
  await db.delete()
  const v1 = new Dexie('sport')
  v1.version(1).stores({
    profile: 'id', customFoods: 'id', portions: 'id, foodRef', favorites: 'foodRef', meals: 'id, date',
    entries: 'id, mealId, createdAt', savedMeals: 'id', expenditures: 'date', weighIns: 'id, date', meta: 'key',
  })
  await v1.open()
  await v1.table('meals').add({ id: 'm1', date: '2026-12-01', name: 'Midi', time: '12:30' })
  v1.close()
  await db.open()
  expect(db.verno).toBe(4)
  expect(await db.meals.get('m1')).toEqual({ id: 'm1', date: '2026-12-01', name: 'Midi', time: '12:30' })
  expect(await db.workouts.count()).toBe(0)
})

test('une base v2 existante passe en v3 sans perdre ses repas ni son programme', async () => {
  db.close()
  await db.delete()
  const v2 = new Dexie('sport')
  v2.version(1).stores({
    profile: 'id', customFoods: 'id', portions: 'id, foodRef', favorites: 'foodRef', meals: 'id, date',
    entries: 'id, mealId, createdAt', savedMeals: 'id', expenditures: 'date', weighIns: 'id, date', meta: 'key',
  })
  v2.version(2).stores({ programSessions: 'id, order', workouts: 'id, status, startedAt', programSettings: 'key' })
  await v2.open()
  await v2.table('meals').add({ id: 'm1', date: '2026-12-01', name: 'Midi', time: '12:30' })
  await v2.table('programSessions').add({ id: 's1', name: 'Pecs', order: 0, exercises: [] })
  v2.close()
  await db.open()
  expect(db.verno).toBe(4)
  expect(await db.meals.get('m1')).toEqual({ id: 'm1', date: '2026-12-01', name: 'Midi', time: '12:30' })
  expect(await db.programSessions.get('s1')).toEqual({ id: 's1', name: 'Pecs', order: 0, exercises: [] })
  expect(await db.supplements.count()).toBe(0)
  expect(await db.supplementIntakes.count()).toBe(0)
})

test('une base v3 existante passe en v4 sans perdre son programme, sans exercice perso', async () => {
  db.close()
  await db.delete()
  const v3 = new Dexie('sport')
  v3.version(1).stores({
    profile: 'id', customFoods: 'id', portions: 'id, foodRef', favorites: 'foodRef', meals: 'id, date',
    entries: 'id, mealId, createdAt', savedMeals: 'id', expenditures: 'date', weighIns: 'id, date', meta: 'key',
  })
  v3.version(2).stores({ programSessions: 'id, order', workouts: 'id, status, startedAt', programSettings: 'key' })
  v3.version(3).stores({ supplements: 'id, order', supplementIntakes: 'id, date, [date+supplementId]' })
  await v3.open()
  await v3.table('programSessions').add({ id: 's1', name: 'Pecs', order: 0, exercises: [] })
  v3.close()
  await db.open()
  expect(db.verno).toBe(4)
  expect(await db.programSessions.get('s1')).toEqual({ id: 's1', name: 'Pecs', order: 0, exercises: [] })
  expect(await db.customExercises.count()).toBe(0)
})

test('DATA_TABLES contient la table des exercices perso', () =>
  expect(DATA_TABLES.map((t) => t.name)).toContain('customExercises'))
