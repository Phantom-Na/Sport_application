import { NBSP } from '../lib/text'

/** 2182 → « 2 182 », avec une espace insécable bien visible (l'espace fine du français se perd dans Lexend). */
export const fmtInt = (n: number) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, NBSP)

export function fmtSigned(n: number): string {
  const r = Math.round(n)
  if (r === 0) return '0'
  return `${r > 0 ? '+' : '−'}${fmtInt(Math.abs(r))}`
}

export const fmtGrams = (g: number) => `${g.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} g`

/** Date du jour en deux parties : { weekday: 'vendredi', date: '4 décembre 2026' } ; sans l'année si c'est celle de `now`. */
export function fmtDayParts(key: string, now?: Date): { weekday: string; date: string } {
  const d = new Date(`${key}T12:00:00`)
  return {
    weekday: d.toLocaleDateString('fr-FR', { weekday: 'long' }),
    date: d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(d.getFullYear() === now?.getFullYear() ? {} : { year: 'numeric' }) }),
  }
}

/** Pourcentage arrondi de la cible (0 sans cible). */
export const percentOf = (value: number, target: number) => (target > 0 ? Math.round((value / target) * 100) : 0)
