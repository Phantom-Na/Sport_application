import Dexie, { type EntityTable, type Table } from 'dexie'
import type {
  CustomExercise,
  CustomFood,
  DayTemplate,
  Duel,
  DuelDay,
  Entry,
  Expenditure,
  Favorite,
  Football,
  Measurement,
  Meal,
  MetaRow,
  PhotoFile,
  Plan,
  Portion,
  Profile,
  ProgramSession,
  ProgramSetting,
  ProgressPhoto,
  Ride,
  Run,
  SavedMeal,
  Supplement,
  SupplementIntake,
  Swim,
  WaterRow,
  WeighIn,
  Workout,
} from './types'

export class SportDb extends Dexie {
  profile!: EntityTable<Profile, 'id'>
  customFoods!: EntityTable<CustomFood, 'id'>
  portions!: EntityTable<Portion, 'id'>
  favorites!: EntityTable<Favorite, 'foodRef'>
  meals!: EntityTable<Meal, 'id'>
  entries!: EntityTable<Entry, 'id'>
  savedMeals!: EntityTable<SavedMeal, 'id'>
  expenditures!: EntityTable<Expenditure, 'date'>
  weighIns!: EntityTable<WeighIn, 'id'>
  meta!: EntityTable<MetaRow, 'key'>
  programSessions!: EntityTable<ProgramSession, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  programSettings!: EntityTable<ProgramSetting, 'key'>
  supplements!: EntityTable<Supplement, 'id'>
  supplementIntakes!: EntityTable<SupplementIntake, 'id'>
  customExercises!: EntityTable<CustomExercise, 'id'>
  dayTemplates!: EntityTable<DayTemplate, 'id'>
  water!: EntityTable<WaterRow, 'date'>
  measurements!: EntityTable<Measurement, 'id'>
  photos!: EntityTable<ProgressPhoto, 'id'>
  photoFiles!: EntityTable<PhotoFile, 'id'>
  runs!: EntityTable<Run, 'id'>
  rides!: EntityTable<Ride, 'id'>
  swims!: EntityTable<Swim, 'id'>
  football!: EntityTable<Football, 'id'>
  duel!: EntityTable<Duel, 'id'>
  duelDays!: EntityTable<DuelDay, 'date'>
  plans!: EntityTable<Plan, 'id'>

  constructor() {
    super('sport')
    this.version(1).stores({
      profile: 'id',
      customFoods: 'id',
      portions: 'id, foodRef',
      favorites: 'foodRef',
      meals: 'id, date',
      entries: 'id, mealId, createdAt',
      savedMeals: 'id',
      expenditures: 'date',
      weighIns: 'id, date',
      meta: 'key',
    })
    this.version(2).stores({
      programSessions: 'id, order',
      workouts: 'id, status, startedAt',
      programSettings: 'key',
    })
    this.version(3).stores({
      supplements: 'id, order',
      supplementIntakes: 'id, date, [date+supplementId]',
    })
    this.version(4).stores({
      customExercises: 'id',
    })
    this.version(5).stores({
      dayTemplates: 'id',
    })
    this.version(6).stores({
      water: 'date',
    })
    this.version(7).stores({
      measurements: 'id, date',
      photos: 'id, date',
      photoFiles: 'id',
    })
    this.version(8).stores({
      runs: 'id, date',
    })
    this.version(9).stores({
      rides: 'id, date',
    })
    this.version(10).stores({
      swims: 'id, date',
    })
    this.version(11).stores({
      football: 'id, date',
    })
    this.version(12).stores({
      duel: 'id',
      duelDays: 'date',
    })
    this.version(13).stores({
      plans: 'id, date',
    })
  }
}

export const db = new SportDb()

/** Tables contenant les données de l'utilisateur (tout sauf `meta`). */
export const DATA_TABLES: Table[] = [
  db.profile,
  db.customFoods,
  db.portions,
  db.favorites,
  db.meals,
  db.entries,
  db.savedMeals,
  db.expenditures,
  db.weighIns,
  db.programSessions,
  db.workouts,
  db.programSettings,
  db.supplements,
  db.supplementIntakes,
  db.customExercises,
  db.dayTemplates,
  db.water,
  db.measurements,
  db.photos,
  db.photoFiles,
  db.runs,
  db.rides,
  db.swims,
  db.football,
  db.duel,
  db.duelDays,
  db.plans,
]

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    const persist = navigator.storage?.persist
    if (typeof persist !== 'function') return false
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

export async function ensureFirstUse(now: Date): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    const existing = await db.meta.get('firstUseAt')
    if (!existing) await db.meta.put({ key: 'firstUseAt', value: now.toISOString() })
  })
}
