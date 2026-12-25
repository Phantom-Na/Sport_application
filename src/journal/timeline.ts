import { db } from '../db/db'
import type { Entry, Football, Meal, ProgramSession, Ride, Run, Supplement, SupplementIntake, Swim, Workout } from '../db/types'
import { addDays, nowTimeHHMM, toLocalDateKey } from '../lib/dates'
import { nextSession } from '../workout/cycle'
import { finishedInOrder, weekSessions } from '../workout/progress'
import type { MealWithEntries } from './journalRepo'

type Finished = Workout & { endedAt: string }

/** Une ligne du fil de la journée. `time` : heure affichée, `null` quand elle n'aurait pas de sens. */
export type TimelineItem =
  | { kind: 'meal'; key: string; time: string; meal: Meal; entries: Entry[] }
  | { kind: 'proposal'; key: string; time: string; name: string }
  | { kind: 'taken'; key: string; time: string | null; intakes: SupplementIntake[] }
  | { kind: 'to-take'; key: string; supplements: Supplement[] }
  | { kind: 'run'; key: string; time: string; run: Run }
  | { kind: 'ride'; key: string; time: string; ride: Ride }
  | { kind: 'swim'; key: string; time: string; swim: Swim }
  | { kind: 'football'; key: string; time: string; football: Football }
  | { kind: 'done-workout'; key: string; time: string; workout: Finished }
  | { kind: 'running'; key: string; time: string | null; workout: Workout }
  | { kind: 'next-workout'; key: string; session: ProgramSession }
  | { kind: 'goal-reached'; key: string }

export interface TimelineInput {
  date: string
  now: Date
  meals: MealWithEntries[]
  /** Heure du dernier repas de chaque nom (clé : `mealKey`). */
  lastTimes: ReadonlyMap<string, string>
  supplements: Supplement[]
  intakes: SupplementIntake[]
  program?: { sessions: ProgramSession[]; workouts: Workout[]; goal: number }
  runs?: Run[]
  rides?: Ride[]
  swims?: Swim[]
  football?: Football[]
}

/** « Petit-déjeuner » et « petit dejeuner » sont le même repas : ni accent, ni casse, ni ponctuation. */
export const mealKey = (name: string) =>
  name
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

/** Les repas proposés chaque jour, à leur heure habituelle. */
const MAIN_MEALS = [
  { name: 'Petit-déjeuner', usual: '08:00' },
  { name: 'Déjeuner', usual: '12:30' },
  { name: 'Dîner', usual: '20:00' },
]
/** Repas qui ne remplacent jamais un grand repas, même pris juste avant ou juste après. */
const NEVER_REPLACES = new Set(['Collation', 'Goûter', 'Collation du soir', ...MAIN_MEALS.map((m) => m.name)].map(mealKey))
/** L'heure du dernier repas n'est reprise que si elle reste proche de l'habitude : un dîner rattrapé est noté à midi. */
const USUAL_WITHIN_MIN = 120
const REPLACES_WITHIN_MIN = 90
const SAME_TILE_MS = 30 * 60_000

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
const gap = (a: string, b: string) => Math.abs(minutes(a) - minutes(b))

function proposals(meals: MealWithEntries[], lastTimes: ReadonlyMap<string, string>): TimelineItem[] {
  return MAIN_MEALS.flatMap(({ name, usual }) => {
    const last = lastTimes.get(mealKey(name))
    const time = last && gap(last, usual) < USUAL_WITHIN_MIN ? last : usual
    const covered = meals.some(({ meal, entries }) => {
      const key = mealKey(meal.name)
      return key === mealKey(name) || (entries.length > 0 && !NEVER_REPLACES.has(key) && gap(meal.time, time) < REPLACES_WITHIN_MIN)
    })
    return covered ? [] : [{ kind: 'proposal' as const, key: `proposal-${name}`, time, name }]
  })
}

/** Prises regroupées quand elles se suivent de près ; celles cochées un autre jour restent ensemble, sans heure. */
function takenTiles(date: string, intakes: SupplementIntake[]): TimelineItem[] {
  const sameDay = (i: SupplementIntake) => toLocalDateKey(new Date(i.takenAt)) === date
  const groups: SupplementIntake[][] = []
  for (const i of intakes.filter(sameDay).sort((a, b) => a.takenAt - b.takenAt)) {
    const group = groups.at(-1)
    if (group && i.takenAt - group[0].takenAt < SAME_TILE_MS) group.push(i)
    else groups.push([i])
  }
  const later = intakes.filter((i) => !sameDay(i))
  return [
    ...groups.map((g) => ({ kind: 'taken' as const, key: `taken-${g[0].id}`, time: nowTimeHHMM(new Date(g[0].takenAt)), intakes: g })),
    ...(later.length > 0 ? [{ kind: 'taken' as const, key: 'taken-later', time: null, intakes: later }] : []),
  ]
}

/** L'heure à laquelle ranger une séance sur `date` : celle de `iso` si c'est ce jour-là. */
const timeOn = (date: string, iso: string) => {
  const d = new Date(iso)
  return toLocalDateKey(d) === date ? nowTimeHHMM(d) : null
}

function workoutTiles({ date, now, program }: TimelineInput, isToday: boolean): TimelineItem[] {
  if (!program) return []
  const { sessions, workouts, goal } = program
  // Le jour d'une séance est celui où elle se termine : la même règle que l'XP et la semaine.
  const done = finishedInOrder(workouts).filter((w) => timeOn(date, w.endedAt) !== null)
  const tiles: TimelineItem[] = done.map((workout) => ({
    kind: 'done-workout',
    key: workout.id,
    time: timeOn(date, workout.startedAt) ?? nowTimeHHMM(new Date(workout.endedAt)),
    workout,
  }))
  if (!isToday) return tiles
  const running = workouts.find((w) => w.status === 'en-cours')
  if (running) return [...tiles, { kind: 'running', key: running.id, time: timeOn(date, running.startedAt), workout: running }]
  const session = nextSession(sessions, workouts)
  if (done.length > 0 || !session) return tiles
  return [weekSessions(workouts, now) >= goal ? { kind: 'goal-reached', key: 'goal-reached' } : { kind: 'next-workout', key: 'next-workout', session }]
}

/** Au même moment, ce qui a une heure passe devant, puis les compléments à prendre, puis la séance. */
const RANK: Partial<Record<TimelineItem['kind'], number>> = { 'to-take': 1, running: 2, 'next-workout': 2, 'goal-reached': 2 }

/**
 * La journée dans l'ordre : ce qui a une heure à son heure, ce qui reste à faire à l'heure qu'il est
 * (à la fin un autre jour qu'aujourd'hui, avec les prises rattrapées après coup).
 */
export function buildTimeline(input: TimelineInput): TimelineItem[] {
  const { date, now, meals, lastTimes, supplements, intakes, runs = [], rides = [], swims = [], football = [] } = input
  const isToday = toLocalDateKey(now) === date
  const taken = new Set(intakes.map((i) => i.supplementId))
  const toTake = supplements.filter((s) => !taken.has(s.id))
  const items: TimelineItem[] = [
    ...meals.map(({ meal, entries }) => ({ kind: 'meal' as const, key: meal.id, time: meal.time, meal, entries })),
    ...(isToday ? proposals(meals, lastTimes) : []),
    ...takenTiles(date, intakes),
    ...(toTake.length > 0 ? [{ kind: 'to-take' as const, key: 'to-take', supplements: toTake }] : []),
    ...workoutTiles(input, isToday),
    ...runs.filter((r) => r.date === date).map((run) => ({ kind: 'run' as const, key: run.id, time: run.time, run })),
    ...rides.filter((r) => r.date === date).map((ride) => ({ kind: 'ride' as const, key: ride.id, time: ride.time, ride })),
    ...swims.filter((s) => s.date === date).map((swim) => ({ kind: 'swim' as const, key: swim.id, time: swim.time, swim })),
    ...football.filter((f) => f.date === date).map((f) => ({ kind: 'football' as const, key: f.id, time: f.time, football: f })),
  ]
  const END = '99:99'
  const place = (i: TimelineItem) => {
    const time = 'time' in i ? i.time : null
    if (time !== null) return time
    return isToday && i.kind !== 'taken' ? nowTimeHHMM(now) : END
  }
  // Le tri garde l'ordre d'arrivée à égalité.
  return items.sort((a, b) => place(a).localeCompare(place(b)) || (RANK[a.kind] ?? 0) - (RANK[b.kind] ?? 0))
}

/** L'heure du repas le plus récent de chaque nom, sur les 60 jours avant `before` (exclu). */
export async function lastMealTimes(before: string): Promise<Map<string, string>> {
  const meals = await db.meals.where('date').between(addDays(before, -60), before, true, false).sortBy('date')
  return new Map(meals.map((m) => [mealKey(m.name), m.time]))
}
