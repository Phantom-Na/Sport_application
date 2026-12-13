import { useSyncExternalStore } from 'react'
import { toLocalDateKey } from '../lib/dates'

export const ROUTES = {
  today: '/aujourdhui',
  week: '/aujourdhui/semaine',
  dayDetail: '/aujourdhui/detail',
  programme: '/programme',
  exercises: '/programme/exercices',
  customExercise: '/programme/exercices/perso',
  myProgramme: '/programme/mon-programme',
  myProgrammeEdit: '/programme/mon-programme/modifier',
  pickExercise: '/programme/mon-programme/choisir',
  rank: '/programme/echelon',
  progression: '/programme/progression',
  progressionExercise: '/programme/progression/exercice',
  workout: '/programme/seance',
  nutrition: '/nutrition',
  supplements: '/nutrition/complements',
  settings: '/reglages',
  profile: '/reglages/profil',
  weight: '/reglages/profil/poids',
  measurements: '/reglages/profil/mensurations',
  photos: '/reglages/profil/photos',
  photo: '/reglages/profil/photos/photo',
  backup: '/reglages/sauvegarde',
  about: '/reglages/a-propos',
} as const

/** Anciennes adresses et leur nouvelle place. */
export const REDIRECTS: Record<string, string> = {
  '/repas': ROUTES.nutrition,
  '/reglages/aliments': ROUTES.nutrition,
}

export interface Route {
  path: string
  params: URLSearchParams
}

function parse(hash: string): Route {
  const raw = hash.replace(/^#/, '')
  const [rawPath, query = ''] = raw.split('?')
  const path = REDIRECTS[rawPath] ?? rawPath
  return { path: path || ROUTES.today, params: new URLSearchParams(query) }
}

/** La date « d » de la route si elle est au format AAAA-MM-JJ, sinon aujourd'hui (date locale). */
export function dateParam(params: URLSearchParams): string {
  const d = params.get('d')
  return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : toLocalDateKey(new Date())
}

export function currentRoute(): Route {
  return parse(location.hash)
}

export function navigate(path: string): void {
  location.hash = path
}

/** Ancienne adresse dans la barre : remplacée par la nouvelle (requête gardée), sans étape d'historique.
 *  Lit l'adresse du moment, jamais celle d'un affichage passé, pour ne pas avaler une navigation. */
export function replaceOldAddress(): void {
  const [rawPath, query] = location.hash.replace(/^#/, '').split('?')
  const target = REDIRECTS[rawPath]
  if (target) history.replaceState(history.state, '', `#${target}${query !== undefined ? `?${query}` : ''}`)
}

function subscribe(onChange: () => void): () => void {
  const listener = () => {
    replaceOldAddress()
    onChange()
  }
  replaceOldAddress()
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

export function useHashRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash)
  return parse(hash)
}
