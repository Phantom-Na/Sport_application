import { db } from '../db/db'
import type { Football, Plan, Swim } from '../db/types'
import type { ProgramSession, Supplement, SupplementIntake, Workout } from '../db/types'
import { resetDb } from '../test/resetDb'
import { backupFileName, exportAll, importReplaceAll, isBackupOverdue, parseBackup, type BackupFile } from './backup'

beforeEach(resetDb)

test('aller-retour export → import', async () => {
  await db.weighIns.add({ id: 'w1', date: '2026-12-03', kg: 72.5 })
  const b = await exportAll(new Date())
  await resetDb()
  await importReplaceAll(b)
  expect(await db.weighIns.get('w1')).toEqual({ id: 'w1', date: '2026-12-03', kg: 72.5 })
})

test('l’import remplace tout', async () => {
  await db.weighIns.add({ id: 'b', date: '2026-12-02', kg: 80 })
  const backupB = await exportAll(new Date())
  await resetDb()
  await db.weighIns.add({ id: 'a', date: '2026-12-01', kg: 70 })
  await db.expenditures.add({ date: '2026-12-01', kcal: 3000 })
  await importReplaceAll(backupB)
  expect((await db.weighIns.toArray()).map((w) => w.id)).toEqual(['b'])
  expect(await db.expenditures.count()).toBe(0)
})

test('l’export passe par du texte JSON sans perte', async () => {
  await db.meals.add({ id: 'm1', date: '2026-12-03', name: 'Déjeuner', time: '12:45' })
  const text = JSON.stringify(await exportAll(new Date('2026-12-03T10:00:00Z')))
  const parsed = parseBackup(text)
  expect(parsed.exportedAt).toBe('2026-12-03T10:00:00.000Z')
  expect(parsed.data.meals).toEqual([{ id: 'm1', date: '2026-12-03', name: 'Déjeuner', time: '12:45' }])
})

test('meta n’est pas exportée', async () => {
  await db.meta.put({ key: 'firstUseAt', value: '2026-01-01T00:00:00.000Z' })
  expect(Object.keys((await exportAll(new Date())).data)).not.toContain('meta')
})

test('nom du fichier', () => expect(backupFileName(new Date(2026, 11, 3, 23, 30))).toBe('sport-sauvegarde-2026-12-03.json'))
test('nom du fichier juste après minuit (jour local)', () => expect(backupFileName(new Date(2026, 11, 4, 0, 10))).toBe('sport-sauvegarde-2026-12-04.json'))

test.each([
  ['pas du JSON', '\x89PNG\r\n', "Ce fichier n'est pas une sauvegarde de l'app."],
  ['autre JSON', '{"foo":1}', "Ce fichier n'est pas une sauvegarde de l'app."],
  ['données mal formées', JSON.stringify({ format: 'sport-backup', schemaVersion: 1, exportedAt: '', data: { meals: 'x' } }), "Ce fichier n'est pas une sauvegarde de l'app."],
  [
    'version future',
    JSON.stringify({ format: 'sport-backup', schemaVersion: 99, exportedAt: '', data: {} }),
    "Cette sauvegarde vient d'une version plus récente de l'app. Mets l'app à jour puis réessaie.",
  ],
])('%s → message clair', (_, text, msg) => expect(() => parseBackup(text)).toThrow(msg))

test('table absente → tableau vide', () => {
  const b = parseBackup(JSON.stringify({ format: 'sport-backup', schemaVersion: 1, exportedAt: 'x', data: {} }))
  expect(b.data.weighIns).toEqual([])
})

test('import en échec → données intactes', async () => {
  await db.weighIns.add({ id: 'w1', date: '2026-12-01', kg: 70 })
  const bad = {
    format: 'sport-backup',
    schemaVersion: 1,
    exportedAt: '',
    data: { weighIns: [{ id: 'x' }, { id: 'x' }] },
  } as BackupFile
  await expect(importReplaceAll(bad)).rejects.toThrow()
  expect(await db.weighIns.count()).toBe(1)
})

test('rappel : jamais sauvegardé, première utilisation il y a 3 j → non', () =>
  expect(isBackupOverdue({ lastBackupAt: null, firstUseAt: '2026-11-30T00:00:00Z' }, new Date('2026-12-03T00:00:00Z'))).toBe(false))
test('rappel : jamais sauvegardé, première utilisation il y a 8 j → oui', () =>
  expect(isBackupOverdue({ lastBackupAt: null, firstUseAt: '2026-11-25T00:00:00Z' }, new Date('2026-12-03T00:00:00Z'))).toBe(true))
test('rappel : dernière sauvegarde il y a plus de 7 j → oui', () =>
  expect(isBackupOverdue({ lastBackupAt: '2026-11-25T00:00:00Z', firstUseAt: '2026-01-01T00:00:00Z' }, new Date('2026-12-03T00:00:00Z'))).toBe(true))
test('rappel : dernière sauvegarde il y a 2 j → non', () =>
  expect(isBackupOverdue({ lastBackupAt: '2026-12-01T00:00:00Z', firstUseAt: '2026-01-01T00:00:00Z' }, new Date('2026-12-03T00:00:00Z'))).toBe(false))

const session: ProgramSession = { id: 's1', name: 'Pecs / Triceps', order: 0, exercises: [{ exerciseId: 'bench-press', name: 'Développé couché à la barre', sets: 3, mode: 'poids' }] }
const workout: Workout = {
  id: 'w1', templateId: 's1', name: 'Pecs / Triceps', startedAt: '2026-12-07T17:00:00.000Z', endedAt: '2026-12-07T18:00:00.000Z',
  status: 'terminee', weeklyGoal: 3,
  exercises: [{ exerciseId: 'bench-press', name: 'Développé couché à la barre', mode: 'poids', plannedSets: 1, sets: [{ weight: 60, reps: 10, at: '2026-12-07T17:10:00.000Z' }] }],
}

test('la sauvegarde contient séances-modèles, séances et objectif', async () => {
  await db.programSessions.add(session)
  await db.workouts.add(workout)
  await db.programSettings.put({ key: 'weeklyGoal', value: 4 })
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  expect(b.schemaVersion).toBe(13)
  await resetDb()
  await importReplaceAll(b)
  expect(await db.programSessions.toArray()).toEqual([session])
  expect(await db.workouts.toArray()).toEqual([workout])
  expect(await db.programSettings.get('weeklyGoal')).toEqual({ key: 'weeklyGoal', value: 4 })
})

test('une sauvegarde de version 1 se restaure avec un programme vide', async () => {
  await db.programSessions.add(session)
  const v1 = { format: 'sport-backup', schemaVersion: 1, exportedAt: '2026-12-01T10:00:00.000Z', data: { meals: [{ id: 'm1', date: '2026-12-01', name: 'Midi', time: '12:30' }] } }
  await importReplaceAll(parseBackup(JSON.stringify(v1)))
  expect(await db.programSessions.count()).toBe(0)
  expect(await db.meals.count()).toBe(1)
})

const supplement: Supplement = {
  id: 'sup1', name: 'Whey', dose: '1 shaker', order: 0,
  food: { foodRef: 'custom:w', foodName: 'Whey (Marque)', grams: 30, per100: { kcal: 390, protein: 80, carbs: 6, fat: 5 } },
}
const intake: SupplementIntake = {
  id: '2026-12-10|sup1', date: '2026-12-10', supplementId: 'sup1', name: 'Whey', dose: '1 shaker',
  food: { foodName: 'Whey (Marque)', grams: 30, per100: { kcal: 390, protein: 80, carbs: 6, fat: 5 } }, takenAt: 1765360000000,
}

test('compléments et prises font l’aller-retour', async () => {
  await db.supplements.add(supplement)
  await db.supplementIntakes.add(intake)
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  await resetDb()
  await importReplaceAll(b)
  expect(await db.supplements.toArray()).toEqual([supplement])
  expect(await db.supplementIntakes.toArray()).toEqual([intake])
})

test('une sauvegarde de version 2 se restaure sans compléments', async () => {
  await db.supplements.add(supplement)
  await db.supplementIntakes.add(intake)
  const v2 = { format: 'sport-backup', schemaVersion: 2, exportedAt: '2026-12-09T10:00:00.000Z', data: { meals: [{ id: 'm1', date: '2026-12-01', name: 'Midi', time: '12:30' }] } }
  await importReplaceAll(parseBackup(JSON.stringify(v2)))
  expect(await db.supplements.count()).toBe(0)
  expect(await db.supplementIntakes.count()).toBe(0)
  expect(await db.meals.count()).toBe(1)
})

test('la sauvegarde emporte les exercices perso', async () => {
  const mine = { id: 'perso:p1', name: 'Presse Technogym', group: 'quadriceps', mode: 'poids' as const, notes: 'Siège cran 4' }
  await db.customExercises.add(mine)
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  await resetDb()
  await importReplaceAll(b)
  expect(await db.customExercises.toArray()).toEqual([mine])
})

test('une sauvegarde de version 3 se restaure sans exercices perso', async () => {
  await db.customExercises.add({ id: 'perso:p1', name: 'Presse', mode: 'poids' })
  const v3 = { format: 'sport-backup', schemaVersion: 3, exportedAt: '2026-12-10T10:00:00.000Z', data: { meals: [{ id: 'm1', date: '2026-12-01', name: 'Midi', time: '12:30' }] } }
  await importReplaceAll(parseBackup(JSON.stringify(v3)))
  expect(await db.customExercises.count()).toBe(0)
  expect(await db.meals.count()).toBe(1)
})

test('un aliment à code-barres garde son code après sauvegarde et restauration', async () => {
  const food = { id: 'f1', name: 'Skyr', per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2 }, barcode: '3017620422003' }
  await db.customFoods.add(food)
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  await resetDb()
  await importReplaceAll(b)
  expect(await db.customFoods.get('f1')).toEqual(food)
})

test('la sauvegarde emporte les journées types', async () => {
  const day = {
    id: 't1',
    name: 'Journée type',
    meals: [{ name: 'Midi', time: '12:30', items: [{ foodRef: 'ciqual:1' as const, foodName: 'Riz', grams: 200, per100: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 } }] }],
  }
  await db.dayTemplates.add(day)
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  expect(b.schemaVersion).toBe(13)
  await resetDb()
  await importReplaceAll(b)
  expect(await db.dayTemplates.toArray()).toEqual([day])
})

test('une sauvegarde de version 4 se restaure sans journée type', async () => {
  await db.dayTemplates.add({ id: 't1', name: 'Journée type', meals: [] })
  const v4 = { format: 'sport-backup', schemaVersion: 4, exportedAt: '2026-12-12T10:00:00.000Z', data: { meals: [{ id: 'm1', date: '2026-12-01', name: 'Midi', time: '12:30' }] } }
  await importReplaceAll(parseBackup(JSON.stringify(v4)))
  expect(await db.dayTemplates.count()).toBe(0)
  expect(await db.meals.count()).toBe(1)
})

test('la sauvegarde emporte l’eau', async () => {
  await db.water.put({ date: '2026-12-13', ml: 1250 })
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  expect(b.schemaVersion).toBe(13)
  await resetDb()
  await importReplaceAll(b)
  expect(await db.water.toArray()).toEqual([{ date: '2026-12-13', ml: 1250 }])
})

test('une sauvegarde de version 5 se restaure sans eau', async () => {
  await db.water.put({ date: '2026-12-13', ml: 500 })
  const v5 = { format: 'sport-backup', schemaVersion: 5, exportedAt: '2026-12-13T10:00:00.000Z', data: { meals: [{ id: 'm1', date: '2026-12-01', name: 'Midi', time: '12:30' }] } }
  await importReplaceAll(parseBackup(JSON.stringify(v5)))
  expect(await db.water.count()).toBe(0)
  expect(await db.meals.count()).toBe(1)
})

test('la sauvegarde emporte les mesures, les photos et leurs images', async () => {
  await db.measurements.add({ id: 'm1', date: '2026-12-12', cm: { bras: 36.5, taille: 82 } })
  await db.photos.add({ id: 'p1', date: '2026-12-12', pose: 'face', thumb: 'data:image/jpeg;base64,PETIT', bytes: 27 })
  await db.photoFiles.add({ id: 'p1', data: 'data:image/jpeg;base64,GRAND' })
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  expect(b.schemaVersion).toBe(13)
  await resetDb()
  await importReplaceAll(b)
  expect(await db.measurements.toArray()).toEqual([{ id: 'm1', date: '2026-12-12', cm: { bras: 36.5, taille: 82 } }])
  expect(await db.photos.toArray()).toEqual([{ id: 'p1', date: '2026-12-12', pose: 'face', thumb: 'data:image/jpeg;base64,PETIT', bytes: 27 }])
  expect(await db.photoFiles.toArray()).toEqual([{ id: 'p1', data: 'data:image/jpeg;base64,GRAND' }])
})

test('une sauvegarde de version 6 se restaure sans mesures ni photos', async () => {
  await db.measurements.add({ id: 'm1', date: '2026-12-12', cm: { bras: 36 } })
  await db.photos.add({ id: 'p1', date: '2026-12-12', pose: 'dos', thumb: 't', bytes: 1 })
  await db.photoFiles.add({ id: 'p1', data: 'd' })
  const v6 = { format: 'sport-backup', schemaVersion: 6, exportedAt: '2026-12-13T10:00:00.000Z', data: { water: [{ date: '2026-12-13', ml: 500 }] } }
  await importReplaceAll(parseBackup(JSON.stringify(v6)))
  expect(await db.water.count()).toBe(1)
  expect(await db.measurements.count()).toBe(0)
  expect(await db.photos.count()).toBe(0)
  expect(await db.photoFiles.count()).toBe(0)
})

const run = { id: 'r1', date: '2026-12-24', time: '17:10', meters: 8000, seconds: 2592, feeling: 'normal' as const, weeklyGoalKm: 15 }

test('la sauvegarde emporte les courses et leur objectif', async () => {
  await db.runs.add(run)
  await db.programSettings.put({ key: 'weeklyRunKm', value: 15 })
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  expect(b.schemaVersion).toBe(13)
  await resetDb()
  await importReplaceAll(b)
  expect(await db.runs.toArray()).toEqual([run])
  expect(await db.programSettings.get('weeklyRunKm')).toEqual({ key: 'weeklyRunKm', value: 15 })
})

test('une sauvegarde de version 7 se restaure sans course', async () => {
  await db.runs.add(run)
  const v7 = { format: 'sport-backup', schemaVersion: 7, exportedAt: '2026-12-25T10:00:00.000Z', data: { water: [{ date: '2026-12-13', ml: 500 }] } }
  await importReplaceAll(parseBackup(JSON.stringify(v7)))
  expect(await db.water.count()).toBe(1)
  expect(await db.runs.count()).toBe(0)
})

const ride = { id: 'v1', date: '2026-12-24', time: '14:00', meters: 42500, seconds: 6510, climb: 520, weeklyGoalKm: 80 }

test('la sauvegarde emporte les sorties à vélo et leur objectif', async () => {
  await db.rides.add(ride)
  await db.programSettings.put({ key: 'weeklyRideKm', value: 80 })
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  await resetDb()
  await importReplaceAll(b)
  expect(await db.rides.toArray()).toEqual([ride])
  expect(await db.programSettings.get('weeklyRideKm')).toEqual({ key: 'weeklyRideKm', value: 80 })
})

test('une sauvegarde de version 8 se restaure avec ses courses, sans sortie à vélo', async () => {
  await db.rides.add(ride)
  const v8 = { format: 'sport-backup', schemaVersion: 8, exportedAt: '2026-12-25T10:00:00.000Z', data: { runs: [run] } }
  await importReplaceAll(parseBackup(JSON.stringify(v8)))
  expect(await db.runs.toArray()).toEqual([run])
  expect(await db.rides.count()).toBe(0)
})

const swim: Swim = { id: 'n1', date: '2026-12-24', time: '12:15', meters: 1800, seconds: 2304, openWater: true, weeklyGoalKm: 4 }

test('la sauvegarde emporte la natation et son objectif', async () => {
  await db.swims.add(swim)
  await db.programSettings.put({ key: 'weeklySwimKm', value: 4 })
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  await resetDb()
  await importReplaceAll(b)
  expect(await db.swims.toArray()).toEqual([swim])
  expect(await db.programSettings.get('weeklySwimKm')).toEqual({ key: 'weeklySwimKm', value: 4 })
})

test('une sauvegarde de version 9 se restaure avec ses courses et ses sorties, sans natation', async () => {
  await db.swims.add(swim)
  const v9 = { format: 'sport-backup', schemaVersion: 9, exportedAt: '2026-12-25T10:00:00.000Z', data: { runs: [run], rides: [ride] } }
  await importReplaceAll(parseBackup(JSON.stringify(v9)))
  expect(await db.runs.toArray()).toEqual([run])
  expect(await db.rides.toArray()).toEqual([ride])
  expect(await db.swims.count()).toBe(0)
})

const football: Football = { id: 'f1', date: '2026-12-20', time: '15:00', minutes: 90, match: { us: 3, them: 1, goals: 1, assists: 1 }, feeling: 'dur', weeklyGoal: 3 }

test('la sauvegarde emporte le football et son objectif', async () => {
  await db.football.add(football)
  await db.programSettings.put({ key: 'weeklyFootball', value: 3 })
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  await resetDb()
  await importReplaceAll(b)
  expect(await db.football.toArray()).toEqual([football])
  expect(await db.programSettings.get('weeklyFootball')).toEqual({ key: 'weeklyFootball', value: 3 })
})

test('une sauvegarde de version 10 se restaure avec sa natation, sans football', async () => {
  await db.football.add(football)
  const v10 = { format: 'sport-backup', schemaVersion: 10, exportedAt: '2026-12-25T10:00:00.000Z', data: { swims: [swim] } }
  await importReplaceAll(parseBackup(JSON.stringify(v10)))
  expect(await db.swims.toArray()).toEqual([swim])
  expect(await db.football.count()).toBe(0)
})

test('la sauvegarde emporte le défi : prénom, pauses, pompes et vidéos', async () => {
  const duel = { id: 'pompes' as const, rival: 'Sam', pauses: [{ from: '2027-02-14', to: '2027-02-20' }] }
  const day = { date: '2027-02-13', sets: [20, 24], videoSent: true, videoReceived: false }
  await db.duel.add(duel)
  await db.duelDays.add(day)
  const b = parseBackup(JSON.stringify(await exportAll(new Date())))
  await resetDb()
  await importReplaceAll(b)
  expect(await db.duel.toArray()).toEqual([duel])
  expect(await db.duelDays.toArray()).toEqual([day])
})

test('une sauvegarde de version 11 se restaure sans défi commencé', async () => {
  await db.duelDays.add({ date: '2027-01-01', sets: [1] })
  const v11 = { format: 'sport-backup', schemaVersion: 11, exportedAt: '2026-12-25T10:00:00.000Z', data: { water: [{ date: '2026-12-13', ml: 500 }] } }
  await importReplaceAll(parseBackup(JSON.stringify(v11)))
  expect(await db.water.count()).toBe(1)
  expect(await db.duelDays.count()).toBe(0)
})

test('la sauvegarde emporte les entraînements prévus ; une plus ancienne se restaure sans', async () => {
  const plan: Plan = { id: 'p', sport: 'football', date: '2027-01-07', time: '19:00', minutes: 90, weekly: true, until: '2027-02-10', skipped: ['2027-01-21'] }
  await db.plans.add(plan)
  const b = await exportAll(new Date())
  await resetDb()
  await importReplaceAll(parseBackup(JSON.stringify(b)))
  expect(await db.plans.toArray()).toEqual([plan])
  const { plans: _, ...older } = b.data
  await importReplaceAll(parseBackup(JSON.stringify({ ...b, schemaVersion: 12, data: older })))
  expect(await db.plans.count()).toBe(0)
})
