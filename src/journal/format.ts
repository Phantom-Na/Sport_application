import { daysBetween } from '../lib/dates'

export const fmtInt = (n: number) => Math.round(n).toLocaleString('fr-FR')

export function fmtSigned(n: number): string {
  const r = Math.round(n)
  if (r === 0) return '0'
  return `${r > 0 ? '+' : '−'}${Math.abs(r).toLocaleString('fr-FR')}`
}

export const fmtGrams = (g: number) => `${g.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} g`

/** Titre du jour, relatif à aujourd'hui : « Aujourd'hui », « Hier », « Il y a 5 jours »… */
export function fmtDayTitle(date: string, today: string): string {
  const n = daysBetween(today, date)
  if (n === 0) return "Aujourd'hui"
  if (n === -1) return 'Hier'
  if (n === 1) return 'Demain'
  return n < 0 ? `Il y a ${-n} jours` : `Dans ${n} jours`
}

/** « jeudi 3 décembre » */
export const fmtDayFull = (key: string) =>
  new Date(`${key}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

/** Pourcentage arrondi de la cible (0 sans cible). */
export const percentOf = (value: number, target: number) => (target > 0 ? Math.round((value / target) * 100) : 0)
