import type { Plan } from '../db/types'
import { resultText } from '../football/format'
import { addDays, daysBetween, toLocalDateKey } from '../lib/dates'
import { formatKm } from '../running/format'
import { formatMeters } from '../workout/format'
import { finishedInOrder } from '../workout/progress'
import type { ProgramData } from '../workout/useProgramData'

export type CalendarData = Pick<ProgramData, 'workouts' | 'runs' | 'rides' | 'swims' | 'football' | 'plans'>

/** Une séance du calendrier : faite, prévue, ou prévue et pas faite. */
export interface Item {
  /** La séance notée, ou l'entraînement prévu. */
  id: string
  sport: Plan['sport']
  date: string
  /** Début en minutes depuis minuit ; négatif : commencée la veille. */
  from: number
  minutes: number
  state: 'done' | 'planned' | 'missed'
  /** Ce que la séance faite a noté : son nom, sa distance, son score. */
  detail: string
}

const DAY = 24 * 60
/** Ce qui se répète sans fin est montré quatre semaines à l'avance. */
const AHEAD = 28

/** « 19:00 » → 1140 */
export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))

/** Les séances faites. Musculation : au jour où elle se termine, comme l'XP ; les autres sports : au jour du départ. */
export function doneItems({ workouts, runs, rides, swims, football }: CalendarData): Item[] {
  const outing = (sport: Plan['sport'], o: { id: string; date: string; time: string }, minutes: number, detail: string): Item => ({
    id: o.id, sport, date: o.date, from: minutesOf(o.time), minutes: Math.round(minutes), state: 'done', detail,
  })
  return [
    ...finishedInOrder(workouts).map(({ id, name, startedAt, endedAt }): Item => {
      const start = new Date(startedAt)
      const date = toLocalDateKey(new Date(endedAt))
      return {
        id, sport: 'musculation', date, state: 'done', detail: name,
        from: start.getHours() * 60 + start.getMinutes() - daysBetween(toLocalDateKey(start), date) * DAY,
        minutes: Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 60_000)),
      }
    }),
    ...runs.map((r) => outing('course', r, r.seconds / 60, formatKm(r.meters))),
    ...rides.map((r) => outing('velo', r, r.seconds / 60, formatKm(r.meters))),
    ...swims.map((s) => outing('natation', s, s.seconds / 60, formatMeters(s.meters))),
    ...football.map((f) => outing('football', f, f.minutes, f.match ? `Match ${resultText(f.match)}` : 'Entraînement')),
  ]
}

/** Cet entraînement est-il prévu ce jour-là ? */
export function occursOn({ date, weekly, until, skipped }: Plan, day: string): boolean {
  if (!weekly) return day === date
  return day >= date && daysBetween(date, day) % 7 === 0 && (!until || day <= until) && !skipped?.includes(day)
}

/** Ce qui reste prévu une fois les séances du même sport faites : chacune prend la place de la plus proche de son heure. */
function notDone(planned: Item[], done: Item[]): Item[] {
  const left = [...planned]
  for (const { sport, from } of done) {
    const [nearest] = left.filter((p) => p.sport === sport).sort((a, b) => Math.abs(a.from - from) - Math.abs(b.from - from))
    if (nearest) left.splice(left.indexOf(nearest), 1)
  }
  return left
}

/** Tout ce qui est fait ou prévu du jour `first` au jour `last`, dans l'ordre. */
export function itemsBetween(data: CalendarData, first: string, last: string, today: string): Item[] {
  const done = new Map<string, Item[]>()
  for (const item of doneItems(data)) done.set(item.date, [...(done.get(item.date) ?? []), item])
  const items: Item[] = []
  for (let day = first; day <= last; day = addDays(day, 1)) {
    const made = done.get(day) ?? []
    const planned = data.plans
      .filter((p) => occursOn(p, day))
      .map(({ id, sport, time, minutes }): Item => ({ id, sport, date: day, from: minutesOf(time), minutes, state: day < today ? 'missed' : 'planned', detail: '' }))
    items.push(...[...made, ...notDone(planned, made)].sort((a, b) => a.from - b.from))
  }
  return items
}

export function totals(items: Item[]): { done: number; minutes: number; planned: number } {
  const done = items.filter((i) => i.state === 'done')
  return { done: done.length, minutes: done.reduce((sum, i) => sum + i.minutes, 0), planned: items.filter((i) => i.state === 'planned').length }
}

/** Ce qui est prévu à partir d'aujourd'hui : une fois, même dans longtemps ; chaque semaine, les quatre prochaines. */
export function upcoming(data: CalendarData, today: string): Item[] {
  const soon = addDays(today, AHEAD - 1)
  const once = data.plans.filter((p) => !p.weekly)
  const last = once.reduce((max, p) => (p.date > max ? p.date : max), soon)
  return itemsBetween(data, today, last, today).filter((i) => i.state === 'planned' && (i.date <= soon || once.some((p) => p.id === i.id)))
}

/** Le jour de la plus ancienne séance, faite ou prévue : on ne remonte pas plus haut. */
export const firstDate = (data: CalendarData, today: string): string =>
  [...doneItems(data), ...data.plans].reduce((min, { date }) => (date < min ? date : min), today)

/** Hauteur d'une heure dans la semaine, en pixels. */
export const HOUR_PX = 33
/** Assez haut pour le dessin du sport. */
const MIN_PX = 20

/** De quelle heure à quelle heure montrer la semaine : de 8 h à 21 h, plus si une séance déborde. */
export const hoursOf = (items: Item[]): [open: number, close: number] => [
  Math.max(0, Math.min(8, ...items.map((i) => Math.floor(i.from / 60)))),
  Math.min(24, Math.max(21, ...items.map((i) => Math.ceil((i.from + i.minutes) / 60)))),
]

export interface Block {
  item: Item
  top: number
  height: number
  /** Sa colonne, parmi celles des séances qui se chevauchent. */
  lane: number
  lanes: number
}

/** La place des séances d'un jour, dans l'ordre de leur début ; celles qui se chevauchent se partagent la largeur. */
export function blocksOf(items: Item[], [open, close]: [number, number]): Block[] {
  const y = (minutes: number) => (Math.min(DAY, Math.max(0, minutes)) / 60 - open) * HOUR_PX
  const end = (b: Block) => b.top + b.height
  let group: Block[] = []
  return items.map((item) => {
    const height = Math.max(MIN_PX, y(item.from + item.minutes) - y(item.from))
    const block: Block = { item, top: Math.min(y(item.from), (close - open) * HOUR_PX - height), height, lane: 0, lanes: 1 }
    if (group.every((b) => end(b) <= block.top)) group = []
    const taken = new Set(group.filter((b) => end(b) > block.top).map((b) => b.lane))
    while (taken.has(block.lane)) block.lane += 1
    group.push(block)
    const lanes = Math.max(...group.map((b) => b.lane)) + 1
    for (const b of group) b.lanes = lanes
    return block
  })
}
