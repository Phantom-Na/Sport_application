import { ROUTES } from '../app/router'
import { rideHref } from '../cycling/format'
import type { Plan } from '../db/types'
import { footballHref } from '../football/format'
import { addDays } from '../lib/dates'
import { runHref } from '../running/format'
import { swimHref } from '../swimming/format'
import { longDate, shortDate } from '../workout/format'
import { BallIcon, BikeIcon, DumbbellIcon, RunnerIcon, SwimmerIcon } from '../workout/sportIcons'
import type { Item } from './calendar'

export const SPORTS = {
  musculation: { name: 'Musculation', short: 'Muscu', theme: 'strength-theme', Icon: DumbbellIcon, doneHref: (id: string, from: string) => `#${ROUTES.workout}?fin=${id}&retour=${encodeURIComponent(from)}` },
  course: { name: 'Course à pied', short: 'Course', theme: 'run-theme', Icon: RunnerIcon, doneHref: runHref },
  velo: { name: 'Vélo', short: 'Vélo', theme: 'bike-theme', Icon: BikeIcon, doneHref: rideHref },
  natation: { name: 'Natation', short: 'Natation', theme: 'swim-theme', Icon: SwimmerIcon, doneHref: swimHref },
  football: { name: 'Football', short: 'Foot', theme: 'foot-theme', Icon: BallIcon, doneHref: footballHref },
} satisfies Record<Plan['sport'], unknown>

export const VIEWS = { mois: 'Mois', semaine: 'Semaine', liste: 'Liste' }
export type View = keyof typeof VIEWS
export const viewOf = (params: URLSearchParams): View => {
  const view = params.get('vue')
  return view === 'semaine' || view === 'liste' ? view : 'mois'
}

const address = (path: string, view: View, day: string, today: string, id?: string) => {
  const query = new URLSearchParams({ ...(view !== 'mois' ? { vue: view } : {}), ...(day !== today || id ? { d: day } : {}), ...(id ? { id } : {}) }).toString()
  return query ? `${path}?${query}` : path
}
/** Le calendrier sur cette vue et ce jour ; sans `?d=`, il suit aujourd'hui. */
export const calendarRoute = (view: View, day: string, today: string) => address(ROUTES.calendar, view, day, today)
/** Le formulaire : prévoir ce jour-là, ou changer l'entraînement `id` prévu ce jour-là (toujours écrit : demain, ce sera un autre jour). */
export const planRoute = (view: View, day: string, today: string, id?: string) => address(ROUTES.planForm, view, day, today, id)

/** « 18:05 » ; après minuit, l'heure du lendemain. */
export function clock(minutes: number): string {
  const m = minutes % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
/** « 12:10 → 13:15 » */
export const hoursText = ({ from, minutes }: Pick<Item, 'from' | 'minutes'>) => `${clock(from)} → ${clock(from + minutes)}`

const noon = (date: string) => `${date}T12:00:00`
/** « 7 – 13 décembre », « 30 nov. – 6 déc. » */
export function weekName(monday: string, today: string): string {
  const now = new Date(noon(today))
  const sunday = addDays(monday, 6)
  return monday.slice(0, 7) === sunday.slice(0, 7)
    ? `${longDate(noon(monday), now).split(' ')[0]} – ${longDate(noon(sunday), now)}`
    : `${shortDate(noon(monday), now)} – ${shortDate(noon(sunday), now)}`
}
