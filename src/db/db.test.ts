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
  expect(db.verno).toBe(13)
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
  expect(db.verno).toBe(13)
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
  expect(db.verno).toBe(13)
  expect(await db.programSessions.get('s1')).toEqual({ id: 's1', name: 'Pecs', order: 0, exercises: [] })
  expect(await db.customExercises.count()).toBe(0)
})

test('DATA_TABLES contient la table des exercices perso', () =>
  expect(DATA_TABLES.map((t) => t.name)).toContain('customExercises'))

test('une base v4 existante passe en v5 sans perdre ses exercices perso, sans journée type', async () => {
  db.close()
  await db.delete()
  const v4 = new Dexie('sport')
  v4.version(1).stores({
    profile: 'id', customFoods: 'id', portions: 'id, foodRef', favorites: 'foodRef', meals: 'id, date',
    entries: 'id, mealId, createdAt', savedMeals: 'id', expenditures: 'date', weighIns: 'id, date', meta: 'key',
  })
  v4.version(2).stores({ programSessions: 'id, order', workouts: 'id, status, startedAt', programSettings: 'key' })
  v4.version(3).stores({ supplements: 'id, order', supplementIntakes: 'id, date, [date+supplementId]' })
  v4.version(4).stores({ customExercises: 'id' })
  await v4.open()
  await v4.table('customExercises').add({ id: 'perso:p1', name: 'Presse', mode: 'poids' })
  v4.close()
  await db.open()
  expect(db.verno).toBe(13)
  expect(await db.customExercises.get('perso:p1')).toEqual({ id: 'perso:p1', name: 'Presse', mode: 'poids' })
  expect(await db.dayTemplates.count()).toBe(0)
})

test('DATA_TABLES contient la table des journées types', () =>
  expect(DATA_TABLES.map((t) => t.name)).toContain('dayTemplates'))

test('une base v5 existante passe en v6 sans perdre ses journées types, sans eau', async () => {
  db.close()
  await db.delete()
  const v5 = new Dexie('sport')
  v5.version(1).stores({
    profile: 'id', customFoods: 'id', portions: 'id, foodRef', favorites: 'foodRef', meals: 'id, date',
    entries: 'id, mealId, createdAt', savedMeals: 'id', expenditures: 'date', weighIns: 'id, date', meta: 'key',
  })
  v5.version(2).stores({ programSessions: 'id, order', workouts: 'id, status, startedAt', programSettings: 'key' })
  v5.version(3).stores({ supplements: 'id, order', supplementIntakes: 'id, date, [date+supplementId]' })
  v5.version(4).stores({ customExercises: 'id' })
  v5.version(5).stores({ dayTemplates: 'id' })
  await v5.open()
  await v5.table('dayTemplates').add({ id: 't1', name: 'Journée type', meals: [] })
  v5.close()
  await db.open()
  expect(db.verno).toBe(13)
  expect(await db.dayTemplates.get('t1')).toEqual({ id: 't1', name: 'Journée type', meals: [] })
  expect(await db.water.count()).toBe(0)
})

test('DATA_TABLES contient la table de l’eau', () => expect(DATA_TABLES.map((t) => t.name)).toContain('water'))

test('une base v6 existante passe en v7 sans rien perdre, sans mesures ni photos', async () => {
  db.close()
  await db.delete()
  const v6 = new Dexie('sport')
  v6.version(1).stores({
    profile: 'id', customFoods: 'id', portions: 'id, foodRef', favorites: 'foodRef', meals: 'id, date',
    entries: 'id, mealId, createdAt', savedMeals: 'id', expenditures: 'date', weighIns: 'id, date', meta: 'key',
  })
  v6.version(2).stores({ programSessions: 'id, order', workouts: 'id, status, startedAt', programSettings: 'key' })
  v6.version(3).stores({ supplements: 'id, order', supplementIntakes: 'id, date, [date+supplementId]' })
  v6.version(4).stores({ customExercises: 'id' })
  v6.version(5).stores({ dayTemplates: 'id' })
  v6.version(6).stores({ water: 'date' })
  await v6.open()
  await v6.table('water').put({ date: '2026-12-13', ml: 750 })
  await v6.table('weighIns').add({ id: 'w', date: '2026-12-13', kg: 72 })
  v6.close()
  await db.open()
  expect(db.verno).toBe(13)
  expect(await db.water.get('2026-12-13')).toEqual({ date: '2026-12-13', ml: 750 })
  expect(await db.weighIns.count()).toBe(1)
  expect(await db.measurements.count()).toBe(0)
  expect(await db.photos.count()).toBe(0)
  expect(await db.photoFiles.count()).toBe(0)
})

test('DATA_TABLES contient les mesures, les photos et leurs images', () =>
  expect(DATA_TABLES.map((t) => t.name)).toEqual(expect.arrayContaining(['measurements', 'photos', 'photoFiles'])))

test('une base v7 existante passe en v13 sans rien perdre, sans course', async () => {
  db.close()
  await db.delete()
  const v7 = new Dexie('sport')
  v7.version(1).stores({
    profile: 'id', customFoods: 'id', portions: 'id, foodRef', favorites: 'foodRef', meals: 'id, date',
    entries: 'id, mealId, createdAt', savedMeals: 'id', expenditures: 'date', weighIns: 'id, date', meta: 'key',
  })
  v7.version(2).stores({ programSessions: 'id, order', workouts: 'id, status, startedAt', programSettings: 'key' })
  v7.version(3).stores({ supplements: 'id, order', supplementIntakes: 'id, date, [date+supplementId]' })
  v7.version(4).stores({ customExercises: 'id' })
  v7.version(5).stores({ dayTemplates: 'id' })
  v7.version(6).stores({ water: 'date' })
  v7.version(7).stores({ measurements: 'id, date', photos: 'id, date', photoFiles: 'id' })
  await v7.open()
  await v7.table('measurements').add({ id: 'm', date: '2026-12-13', cm: { bras: 36 } })
  await v7.table('programSettings').put({ key: 'weeklyGoal', value: 4 })
  v7.close()
  await db.open()
  expect(db.verno).toBe(13)
  expect(await db.measurements.count()).toBe(1)
  expect(await db.programSettings.get('weeklyGoal')).toEqual({ key: 'weeklyGoal', value: 4 })
  expect(await db.runs.count()).toBe(0)
})

test('une base v9 existante passe en v13 sans rien perdre, sans séance de natation ni de football', async () => {
  db.close()
  await db.delete()
  const v9 = new Dexie('sport')
  v9.version(1).stores({
    profile: 'id', customFoods: 'id', portions: 'id, foodRef', favorites: 'foodRef', meals: 'id, date',
    entries: 'id, mealId, createdAt', savedMeals: 'id', expenditures: 'date', weighIns: 'id, date', meta: 'key',
  })
  v9.version(2).stores({ programSessions: 'id, order', workouts: 'id, status, startedAt', programSettings: 'key' })
  v9.version(3).stores({ supplements: 'id, order', supplementIntakes: 'id, date, [date+supplementId]' })
  v9.version(4).stores({ customExercises: 'id' })
  v9.version(5).stores({ dayTemplates: 'id' })
  v9.version(6).stores({ water: 'date' })
  v9.version(7).stores({ measurements: 'id, date', photos: 'id, date', photoFiles: 'id' })
  v9.version(8).stores({ runs: 'id, date' })
  v9.version(9).stores({ rides: 'id, date' })
  await v9.open()
  await v9.table('measurements').add({ id: 'm', date: '2026-12-13', cm: { bras: 36 } })
  await v9.table('programSettings').put({ key: 'weeklyGoal', value: 4 })
  await v9.table('runs').add({ id: 'r', date: '2026-12-24', time: '17:10', meters: 8000, seconds: 2592, weeklyGoalKm: 10 })
  await v9.table('rides').add({ id: 'v', date: '2026-12-24', time: '14:00', meters: 42500, seconds: 6510, climb: 520, weeklyGoalKm: 50 })
  v9.close()
  await db.open()
  expect(db.verno).toBe(13)
  expect(await db.measurements.count()).toBe(1)
  expect(await db.programSettings.get('weeklyGoal')).toEqual({ key: 'weeklyGoal', value: 4 })
  expect(await db.runs.count()).toBe(1)
  expect(await db.rides.get('v')).toMatchObject({ meters: 42500, climb: 520 })
  expect(await db.swims.count()).toBe(0)
  expect(await db.football.count()).toBe(0)
})

test('une base v11 existante passe en v13 sans rien perdre, sans défi commencé', async () => {
  db.close()
  await db.delete()
  const v11 = new Dexie('sport')
  v11.version(1).stores({
    profile: 'id', customFoods: 'id', portions: 'id, foodRef', favorites: 'foodRef', meals: 'id, date',
    entries: 'id, mealId, createdAt', savedMeals: 'id', expenditures: 'date', weighIns: 'id, date', meta: 'key',
  })
  v11.version(2).stores({ programSessions: 'id, order', workouts: 'id, status, startedAt', programSettings: 'key' })
  v11.version(3).stores({ supplements: 'id, order', supplementIntakes: 'id, date, [date+supplementId]' })
  v11.version(4).stores({ customExercises: 'id' })
  v11.version(5).stores({ dayTemplates: 'id' })
  v11.version(6).stores({ water: 'date' })
  v11.version(7).stores({ measurements: 'id, date', photos: 'id, date', photoFiles: 'id' })
  v11.version(8).stores({ runs: 'id, date' })
  v11.version(9).stores({ rides: 'id, date' })
  v11.version(10).stores({ swims: 'id, date' })
  v11.version(11).stores({ football: 'id, date' })
  await v11.open()
  await v11.table('swims').add({ id: 's', date: '2026-12-24', time: '12:00', meters: 1800, seconds: 2304, weeklyGoalKm: 4 })
  await v11.table('football').add({ id: 'f', date: '2026-12-24', time: '18:30', minutes: 90, weeklyGoal: 2 })
  v11.close()
  await db.open()
  expect(db.verno).toBe(13)
  expect(await db.swims.get('s')).toMatchObject({ meters: 1800 })
  expect(await db.football.get('f')).toMatchObject({ minutes: 90 })
  expect([await db.duel.count(), await db.duelDays.count()]).toEqual([0, 0])
  expect(await db.plans.count()).toBe(0)
})

test('DATA_TABLES contient tous les sports, le défi et les entraînements prévus', () =>
  expect(DATA_TABLES.map((t) => t.name)).toEqual(expect.arrayContaining(['runs', 'rides', 'swims', 'football', 'duel', 'duelDays', 'plans'])))
