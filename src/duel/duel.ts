import type { Duel, DuelDay, DuelPause } from '../db/types'
import { addDays, daysBetween, weekdayMondayFirst } from '../lib/dates'

/** Jour 1 du contrat ; chaque jour demande autant de pompes que son numéro. */
export const DUEL_START = '2027-01-01'
export const DUEL_DAYS = 365
export const DUEL_TOTAL = (DUEL_DAYS * (DUEL_DAYS + 1)) / 2

export interface DuelData extends Pick<Duel, 'rival' | 'pauses'> {
  days: DuelDay[]
}

type Pauses = readonly DuelPause[]

/** Numéro du jour, donc ses pompes ; ou pourquoi il n'en a pas. Les jours de pause ne comptent pas : on repart au même numéro. */
export function duelDay(date: string, pauses: Pauses): number | 'before' | 'paused' | 'over' {
  if (date < DUEL_START) return 'before'
  let paused = 0
  const numberOn = (day: string) => daysBetween(DUEL_START, day) + 1 - paused
  for (const { from, to } of pauses) {
    // Une pause d'après la fin (une plus ancienne a été supprimée) ne compte plus.
    if (date < from || numberOn(from) > DUEL_DAYS) break
    if (!to || date < to) return 'paused'
    paused += daysBetween(from, to)
  }
  const number = numberOn(date)
  return number > DUEL_DAYS ? 'over' : number
}

/** Dernier jour du défi ; une pause en cours ne le repousse qu'à la reprise. */
export function duelEnd(pauses: Pauses): string {
  let end = addDays(DUEL_START, DUEL_DAYS - 1)
  for (const { from, to } of pauses) if (to && from <= end) end = addDays(end, daysBetween(from, to))
  return end
}

/** La pause en cours. */
export const openPause = (pauses: Pauses) => pauses.find((p) => !p.to)
/** Premier jour possible d'une nouvelle pause. */
export const pauseFloor = (pauses: Pauses) => pauses.at(-1)?.to ?? DUEL_START

export const countOf = (day: DuelDay | undefined) => day?.sets.reduce((sum, n) => sum + n, 0) ?? 0

export type Missing = 'pushUps' | 'videoSent' | 'videoReceived'

/** Ce qui n'est pas encore noté ce jour-là. */
export function missing(day: DuelDay | undefined, number: number): Missing[] {
  const done = { pushUps: countOf(day) >= number, videoSent: !!day?.videoSent, videoReceived: !!day?.videoReceived }
  return (['pushUps', 'videoSent', 'videoReceived'] as const).filter((what) => !done[what])
}

/** Journée tenue : toutes ses pompes, et la vidéo envoyée. */
export const isHeld = (day: DuelDay | undefined, number: number) => countOf(day) >= number && !!day?.videoSent

const byDate = (days: DuelDay[]) => new Map(days.map((d) => [d.date, d]))

/** Jours tenus de chacun, pompes notées et jours passés où il manque quelque chose. */
export function duelStats({ pauses, days }: DuelData, today: string) {
  const noted = byDate(days)
  const end = duelEnd(pauses)
  const stats = { mine: 0, theirs: 0, total: 0, toCheck: [] as string[] }
  for (let date = DUEL_START; date <= today && date <= end; date = addDays(date, 1)) {
    const number = duelDay(date, pauses)
    if (typeof number !== 'number') continue
    const day = noted.get(date)
    stats.total += Math.min(countOf(day), number)
    if (isHeld(day, number)) stats.mine++
    if (day?.videoReceived) stats.theirs++
    if (date < today && missing(day, number).length) stats.toCheck.push(date)
  }
  return stats
}

/** Le jour du défi d'avant ou d'après, pauses sautées ; aucun avant le départ, après la fin ou dans le futur. */
export function neighbour(date: string, dir: -1 | 1, pauses: Pauses, today: string): string | undefined {
  let next = addDays(date, dir)
  while (next <= today && duelDay(next, pauses) === 'paused') next = addDays(next, dir)
  return next <= today && typeof duelDay(next, pauses) === 'number' ? next : undefined
}

/** `both` : ma journée est complète et la vidéo de l'autre est là ; `sent` : elle se fait attendre ; `missing` : il manque mes pompes ou ma vidéo. */
export type CellState = 'both' | 'sent' | 'missing' | 'paused' | 'next'

export interface DuelMonth {
  name: string
  /** Cases vides avant le premier jour : 0 si le mois commence un lundi. */
  offset: number
  cells: { date: string; state: CellState }[]
}

const MONTHS = ['Janv.', 'Févr.', 'Mars', 'Avril', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']

/** Un carré par jour, du départ à la fin. Pendant une pause, la suite est dessinée comme si l'on reprenait demain. */
export function yearMonths({ pauses, days }: DuelData, today: string): DuelMonth[] {
  const planned = pauses.map((p) => (p.to ? p : { ...p, to: addDays(today, 1) }))
  const noted = byDate(days)
  const end = duelEnd(planned)
  const months: DuelMonth[] = []
  for (let date = DUEL_START; date <= end; date = addDays(date, 1)) {
    const [year, month, day] = date.split('-')
    if (day === '01') {
      const name = MONTHS[Number(month) - 1]
      months.push({ name: DUEL_START.startsWith(year) ? name : `${name} ${year}`, offset: weekdayMondayFirst(date), cells: [] })
    }
    const number = duelDay(date, planned)
    const state = (): CellState => {
      if (typeof number !== 'number') return 'paused'
      const day = noted.get(date)
      if (isHeld(day, number)) return day?.videoReceived ? 'both' : 'sent'
      return date < today ? 'missing' : 'next'
    }
    months.at(-1)!.cells.push({ date, state: state() })
  }
  return months
}
