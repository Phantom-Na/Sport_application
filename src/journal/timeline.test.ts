import type { Entry, Meal, ProgramSession, Supplement, SupplementIntake, Workout } from '../db/types'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { match, training } from '../football/testFootball'
import { ride } from '../cycling/testRides'
import { run } from '../running/testRuns'
import { swim } from '../swimming/testSwims'
import { at, w } from '../workout/testWorkouts'
import { createMeal, type MealWithEntries } from './journalRepo'
import { buildTimeline, lastMealTimes, mealKey, type TimelineInput, type TimelineItem } from './timeline'

const DAY = '2026-12-10' // un jeudi
const now = (h: number, m = 0) => new Date(2026, 11, 10, h, m)

const entry = (mealId: string): Entry => ({ id: `${mealId}-e`, mealId, foodRef: 'custom:x', foodName: 'Riz', grams: 100, per100: { kcal: 130, protein: 3, carbs: 28, fat: 0 }, createdAt: 1 })
const meal = (name: string, time: string, eaten = true): MealWithEntries => {
  const m: Meal = { id: name, date: DAY, name, time }
  return { meal: m, entries: eaten ? [entry(name)] : [] }
}
const supp = (id: string): Supplement => ({ id, name: id, order: 0 })
const intake = (id: string, takenAt: Date): SupplementIntake => ({ id: `${DAY}|${id}`, date: DAY, supplementId: id, name: id, takenAt: takenAt.getTime() })
const session = (id: string, order = 0): ProgramSession => ({ id, name: id, order, exercises: [{ exerciseId: 'bench', name: 'Développé', sets: 3, mode: 'poids' }] })
const program = (workouts: Workout[], goal = 3, sessions = [session('a'), session('b', 1)]) => ({ sessions, workouts, goal })

const build = (over: Partial<TimelineInput> = {}) =>
  buildTimeline({ date: DAY, now: now(7), meals: [], lastTimes: new Map(), supplements: [], intakes: [], ...over })
/** « 08:00 proposal Petit-déjeuner » : une ligne lisible par élément du fil. */
const line = (i: TimelineItem): string => {
  const time = 'time' in i ? (i.time ?? '—') : 'à faire'
  const what =
    i.kind === 'meal' ? i.meal.name
    : i.kind === 'proposal' ? i.name
    : i.kind === 'taken' ? i.intakes.map((t) => t.name).join('+')
    : i.kind === 'to-take' ? i.supplements.map((s) => s.name).join('+')
    : i.kind === 'next-workout' ? i.session.name
    : i.kind === 'goal-reached' ? ''
    : i.kind === 'run' ? `${i.run.meters} m`
    : i.kind === 'ride' ? `${i.ride.meters} m`
    : i.kind === 'swim' ? `${i.swim.meters} m`
    : i.kind === 'football' ? `${i.football.minutes} min`
    : i.workout.templateId
  return `${time} ${i.kind} ${what}`.trim()
}
const lines = (over: Partial<TimelineInput> = {}) => build(over).map(line)

describe('repas proposés', () => {
  test('un matin vide : les trois grands repas, à leur heure habituelle', () => {
    expect(lines()).toEqual(['08:00 proposal Petit-déjeuner', '12:30 proposal Déjeuner', '20:00 proposal Dîner'])
  })

  test('l’heure du dernier repas de ce nom, sauf si elle est à 2 heures ou plus de l’habitude', () => {
    const lastTimes = new Map([[mealKey('Petit-déjeuner'), '07:30'], [mealKey('Déjeuner'), '14:29'], [mealKey('Dîner'), '12:00']])
    expect(lines({ lastTimes })).toEqual(['07:30 proposal Petit-déjeuner', '14:29 proposal Déjeuner', '20:00 proposal Dîner'])
    expect(lines({ lastTimes: new Map([[mealKey('Déjeuner'), '14:30']]) })).toContain('12:30 proposal Déjeuner')
  })

  test('un repas du même nom, même vide ou écrit autrement, retire la proposition', () => {
    expect(lines({ meals: [meal('petit dejeuner', '10:45', false), meal('Dîner ', '19:15')] })).toEqual([
      '10:45 meal petit dejeuner',
      '12:30 proposal Déjeuner',
      '19:15 meal Dîner',
    ])
  })

  test('un autre repas tout proche la retire s’il a des aliments', () => {
    expect(lines({ meals: [meal('Petit-déj habituel', '09:29')] })).not.toContain('08:00 proposal Petit-déjeuner')
    expect(lines({ meals: [meal('Petit-déj habituel', '09:30')] })).toContain('08:00 proposal Petit-déjeuner')
    expect(lines({ meals: [meal('Post-training', '08:10', false)] })).toContain('08:00 proposal Petit-déjeuner')
  })

  test('une collation, un goûter ou un autre grand repas ne la retirent pas', () => {
    const meals = [meal('Collation', '11:15'), meal('Goûter', '18:45'), meal('Collation du soir', '21:00'), meal('Petit-déjeuner', '11:30')]
    expect(lines({ meals })).toEqual(expect.arrayContaining(['12:30 proposal Déjeuner', '20:00 proposal Dîner']))
  })

  test('aucune proposition un autre jour qu’aujourd’hui', () => {
    expect(lines({ now: new Date(2026, 11, 11, 9) })).toEqual([])
    expect(lines({ now: new Date(2026, 11, 9, 9) })).toEqual([])
  })
})

describe('compléments', () => {
  test('cochés à moins de 30 minutes : une même tuile, à l’heure de la première coche', () => {
    const intakes = [intake('créatine', now(8)), intake('whey', now(8, 29)), intake('zinc', now(8, 31))]
    expect(lines({ now: now(9), supplements: ['créatine', 'whey', 'zinc'].map(supp), intakes })).toEqual([
      '08:00 proposal Petit-déjeuner',
      '08:00 taken créatine+whey',
      '08:31 taken zinc',
      '12:30 proposal Déjeuner',
      '20:00 proposal Dîner',
    ])
  })

  test('pas encore pris : placés à l’heure qu’il est aujourd’hui, après les repas un autre jour', () => {
    const supplements = [supp('créatine'), supp('whey')]
    expect(lines({ now: now(16), supplements })).toEqual([
      '08:00 proposal Petit-déjeuner',
      '12:30 proposal Déjeuner',
      'à faire to-take créatine+whey',
      '20:00 proposal Dîner',
    ])
    expect(lines({ now: new Date(2026, 11, 11, 9), supplements, meals: [meal('Dîner', '20:00')], intakes: [intake('whey', now(19))] })).toEqual([
      '19:00 taken whey',
      '20:00 meal Dîner',
      'à faire to-take créatine',
    ])
  })

  test('cochés un autre jour : sans heure, après les repas ; un complément supprimé depuis reste affiché', () => {
    const intakes = [intake('ancien', new Date(2026, 11, 11, 9))]
    expect(lines({ now: new Date(2026, 11, 11, 9), supplements: [supp('whey')], meals: [meal('Dîner', '20:00')], intakes })).toEqual([
      '20:00 meal Dîner',
      '— taken ancien',
      'à faire to-take whey',
    ])
  })
})

describe('séances', () => {
  const workoutLines = (over: Partial<TimelineInput>) => lines(over).filter((l) => /workout|running|goal/.test(l))

  test('à faire : la prochaine du cycle, à l’heure qu’il est, après les compléments', () => {
    expect(lines({ now: now(16), supplements: [supp('whey')], program: program([w(9, 'terminee')]) })).toEqual([
      '08:00 proposal Petit-déjeuner',
      '12:30 proposal Déjeuner',
      'à faire to-take whey',
      'à faire next-workout b',
      '20:00 proposal Dîner',
    ])
  })

  test('finie : sur le jour où elle s’est terminée, à son heure de début', () => {
    expect(workoutLines({ now: now(21), program: program([w(10, 'terminee')]) })).toEqual(['17:00 done-workout a'])
    expect(workoutLines({ now: new Date(2026, 11, 12, 9), program: program([w(10, 'incomplete')]) })).toEqual(['17:00 done-workout a'])
    expect(workoutLines({ now: now(21), program: program([w(9, 'terminee')]) })).toEqual(['à faire next-workout b'])
  })

  test('commencée la veille et finie après minuit : à son heure de fin', () => {
    const late: Workout = { ...w(10, 'terminee'), startedAt: at(9, 23, 40), endedAt: at(10, 0, 25) }
    expect(workoutLines({ now: now(9), program: program([late]) })).toEqual(['00:25 done-workout a'])
  })

  test('deux séances le même jour : deux tuiles ; une séance incomplète suffit à ne plus en proposer', () => {
    expect(workoutLines({ now: now(21), program: program([w(10, 'terminee', undefined, 3, 12), w(10, 'incomplete', undefined, 3, 18, 'b')]) })).toEqual([
      '11:00 done-workout a',
      '17:00 done-workout b',
    ])
  })

  test('en cours : à son heure ; restée ouverte depuis la veille, à l’heure qu’il est ; jamais sur un autre jour', () => {
    expect(workoutLines({ now: now(18), program: program([w(10, 'en-cours')]) })).toEqual(['17:00 running a'])
    const items = lines({ now: now(16), program: program([w(9, 'en-cours')]) })
    expect(items).toEqual(['08:00 proposal Petit-déjeuner', '12:30 proposal Déjeuner', '— running a', '20:00 proposal Dîner'])
    expect(workoutLines({ now: new Date(2026, 11, 11, 9), program: program([w(10, 'en-cours')]) })).toEqual([])
  })

  test('une séance finie aujourd’hui et une autre en cours : les deux s’affichent', () => {
    expect(workoutLines({ now: now(21), program: program([w(10, 'terminee', undefined, 3, 12), w(10, 'en-cours', undefined, 3, 20, 'b')]) })).toEqual([
      '11:00 done-workout a',
      '19:00 running b',
    ])
  })

  test('objectif de la semaine atteint : une ligne à la place de la séance ; rien si elle est finie aujourd’hui', () => {
    expect(workoutLines({ program: program([w(7, 'terminee'), w(8, 'terminee')], 2) })).toEqual(['à faire goal-reached'])
    expect(workoutLines({ now: now(21), program: program([w(7, 'terminee'), w(10, 'terminee')], 2) })).toEqual(['17:00 done-workout a'])
  })

  test('sans programme, ou sans exercice dans le cycle : rien', () => {
    expect(workoutLines({ program: program([], 3, []) })).toEqual([])
    expect(workoutLines({ program: program([w(7, 'terminee')], 1, [{ ...session('a'), exercises: [] }]) })).toEqual([])
    expect(workoutLines({})).toEqual([])
  })
})

describe('lastMealTimes', () => {
  beforeEach(resetDb)

  test('l’heure la plus récente de chaque nom, avant le jour donné, sur 60 jours', async () => {
    await createMeal('2026-10-01', 'Dîner', '21:00')
    await createMeal('2026-12-08', 'Déjeuner', '12:15')
    await createMeal('2026-12-09', 'déjeuner', '13:05')
    await createMeal(DAY, 'Déjeuner', '11:00')
    const times = await lastMealTimes(DAY)
    expect([...times]).toEqual([[mealKey('Déjeuner'), '13:05']])
    expect(await db.meals.count()).toBe(4)
  })
})

test('football : à l’heure du départ, les séances de ce jour seulement', () => {
  expect(lines({ now: now(23), football: [match(9, 1, 0), match(10, 1, 0), training(10, { time: '21:00' }), training(11)] })).toEqual([
    '08:00 proposal Petit-déjeuner',
    '12:30 proposal Déjeuner',
    '15:00 football 90 min',
    '20:00 proposal Dîner',
    '21:00 football 75 min',
  ])
})

test('vélo et natation : à leur heure de départ, ceux de ce jour seulement, mêlés aux courses', () => {
  const rides = [ride(9, 20, 3600), ride(10, 42.5, 6510, 520), ride(11, 20, 3600)]
  expect(lines({ now: now(18), rides, swims: [swim(9, 1500, 2000), swim(10, 1800, 2304, { time: '12:45' })], runs: [run(10, 5, 1700, { time: '13:00' })] })).toEqual([
    '08:00 proposal Petit-déjeuner',
    '12:30 proposal Déjeuner',
    '12:45 swim 1800 m',
    '13:00 run 5000 m',
    '14:00 ride 42500 m',
    '20:00 proposal Dîner',
  ])
})

describe('courses à pied', () => {
  test('à leur heure de départ, celles de ce jour seulement', () => {
    const runs = [run(9, 5, 1700), run(10, 8, 2592, { time: '17:10' }), run(10, 3, 1000, { time: '07:00' }), run(11, 4, 1400)]
    expect(lines({ now: now(18), runs })).toEqual([
      '07:00 run 3000 m',
      '08:00 proposal Petit-déjeuner',
      '12:30 proposal Déjeuner',
      '17:10 run 8000 m',
      '20:00 proposal Dîner',
    ])
  })

  test('la séance du jour reste proposée', () => {
    expect(lines({ now: now(18), runs: [run(10, 8, 2592)], program: program([]) })).toContain('à faire next-workout a')
  })
})
