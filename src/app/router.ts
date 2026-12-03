import { useSyncExternalStore } from 'react'

export const ROUTES = {
  today: '/aujourdhui',
  week: '/aujourdhui/semaine',
  weight: '/poids',
  settings: '/reglages',
  profile: '/reglages/profil',
  myFoods: '/reglages/aliments',
  savedMeals: '/reglages/repas',
  backup: '/reglages/sauvegarde',
  about: '/reglages/a-propos',
} as const

export interface Route {
  path: string
  params: URLSearchParams
}

function parse(hash: string): Route {
  const raw = hash.replace(/^#/, '')
  const [path, query = ''] = raw.split('?')
  return { path: path || ROUTES.today, params: new URLSearchParams(query) }
}

export function currentRoute(): Route {
  return parse(location.hash)
}

export function navigate(path: string): void {
  location.hash = path
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useHashRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash)
  return parse(hash)
}
