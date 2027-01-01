import type { DuelPause } from '../db/types'
import { addDays, daysBetween } from '../lib/dates'
import { NBSP } from '../lib/text'
import { fmt, longDate, plural } from '../workout/format'
import { DUEL_DAYS, DUEL_START, countOf, duelDay, duelStats, isHeld, missing, type DuelData } from './duel'

/** Heure limite de la vidéo, dans le contrat. */
export const LIMIT = `23${NBSP}h${NBSP}59`

const noon = (date: string) => new Date(`${date}T12:00:00`)
/** « 14 février », « 1er janvier 2027 » si ce n'est pas l'année d'aujourd'hui. */
export const dayMonth = (date: string, today: string) => longDate(`${date}T12:00:00`, noon(today))
/** « dimanche 14 février » */
export const dayName = (date: string, today: string) => `${noon(date).toLocaleDateString('fr-FR', { weekday: 'long' })} ${dayMonth(date, today)}`

/** « Janvier », « Janvier 2028 » */
export const monthName = (date: string) => capital(noon(date).toLocaleDateString('fr-FR', { month: 'long', year: date.slice(0, 4) === DUEL_START.slice(0, 4) ? undefined : 'numeric' }))

export const pushUps = (n: number) => `${fmt(n)}${NBSP}${n > 1 ? 'pompes' : 'pompe'}`

/** Où en est le défi aujourd'hui. */
export function duelNow({ pauses, days }: DuelData, today: string) {
  const number = duelDay(today, pauses)
  if (number === 'before') return { kind: 'before' as const, left: daysBetween(today, DUEL_START) }
  if (number === 'over') return { kind: 'over' as const }
  if (number === 'paused') {
    const { from } = pauses.find((p) => p.from <= today && (!p.to || today < p.to))!
    return { kind: 'paused' as const, from, number: duelDay(from, pauses.filter((p) => p.from < from)) as number }
  }
  return { kind: 'day' as const, number, day: days.find((d) => d.date === today) }
}

/** Ce que dit la tuile du défi dans Sport. */
export function duelTile(data: DuelData, today: string): { level: string; done: string; rest: string; share: number; detail: string } {
  const now = duelNow(data, today)
  const level = (text: string) => `365${NBSP}pompes · ${text}`
  if (now.kind === 'before')
    return {
      level: level(`dès le ${dayMonth(DUEL_START, DUEL_START)}`),
      done: String(now.left),
      rest: `${NBSP}jour${now.left > 1 ? 's' : ''} avant le départ`,
      share: 0,
      detail: `Première pompe le ${dayName(DUEL_START, DUEL_START)}`,
    }
  if (now.kind === 'paused')
    return {
      level: level('en pause'),
      done: String(now.number),
      rest: ` ${now.number > 1 ? 'pompes' : 'pompe'} à la reprise`,
      share: 0,
      detail: `En pause depuis le ${dayMonth(now.from, today)}`,
    }
  if (now.kind === 'over') {
    const { mine, total } = duelStats(data, today)
    return { level: level('terminé'), done: String(mine), rest: ` / ${plural(DUEL_DAYS, 'jour')} tenus`, share: mine / DUEL_DAYS, detail: `${pushUps(total)} en tout` }
  }
  const { number, day } = now
  const done = Math.min(countOf(day), number)
  return {
    level: level(`jour ${number} sur ${DUEL_DAYS}`),
    done: String(done),
    rest: ` / ${pushUps(number)} aujourd’hui`,
    share: done / number,
    detail: isHeld(day, number) ? heldLine(data, today) : leftLine(number - done, !!day?.videoSent),
  }
}

const leftLine = (left: number, videoSent: boolean) =>
  left > 0 ? `Encore ${pushUps(left)}${videoSent ? '' : ' et ta vidéo'} avant ${LIMIT}` : `Plus que ta vidéo, avant ${LIMIT}`

function heldLine({ pauses }: DuelData, today: string): string {
  const next = duelDay(addDays(today, 1), pauses)
  return typeof next === 'number' ? `Journée tenue. Demain${NBSP}: ${pushUps(next)}` : `Journée tenue. C’était la dernière${NBSP}!`
}

/** « Sam », ou « l’autre » tant que son prénom n'est pas écrit. */
export const rivalName = (rival: string | undefined) => rival ?? 'l’autre'
/** « de Sam », « d’Élie », « d’Hugo » ; « Ha… » s'aspire le plus souvent : « de Hassan ». */
export const ofRival = (rival: string | undefined) => (rival && /^(h?[eiou]|a|y(?![aeiou]))/i.test(rival.normalize('NFD')) ? `d’${rival}` : `de ${rivalName(rival)}`)

/** « Samedi 13 février : ma vidéo et la vidéo de Sam » : la voix des cases et du mois, sur la même page. */
export function missingText({ pauses, days, rival }: DuelData, date: string, today: string): string {
  const words = { pushUps: 'mes pompes', videoSent: 'ma vidéo', videoReceived: `la vidéo ${ofRival(rival)}` }
  const what = missing(days.find((d) => d.date === date), duelDay(date, pauses) as number).map((m) => words[m])
  const list = what.length > 1 ? `${what.slice(0, -1).join(', ')} et ${what.at(-1)}` : what[0]
  return `${capital(dayName(date, today))}${NBSP}: ${list}`
}

export const capital = (text: string) => text[0].toUpperCase() + text.slice(1)

/** « Du 2 au 7 février », « Le 10 janvier », « Depuis le 14 février » : la pause sans son jour de reprise. */
export function pauseText({ from, to }: DuelPause, today: string): string {
  if (!to) return `Depuis le ${dayMonth(from, today)}`
  const last = addDays(to, -1)
  if (last === from) return `Le ${dayMonth(from, today)}`
  const start = dayMonth(from, today)
  return `Du ${from.slice(0, 7) === last.slice(0, 7) ? start.split(' ')[0] : start} au ${dayMonth(last, today)}`
}
