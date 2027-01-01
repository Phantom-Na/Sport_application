import type { LogMode, ProgramSession, WorkoutSet } from '../db/types'
import { NBSP } from '../lib/text'

/** 7640 → « 7 640 », avec une espace insécable bien visible (l'espace fine du français se perd dans Lexend). */
export const fmt = (n: number) => n.toLocaleString('fr-FR').replace(/\u202f/g, NBSP)
/** « 2 784 m » */
export const formatMeters = (meters: number) => `${fmt(meters)}${NBSP}m`
/** « 1 série », « 3 séries » : le nombre reste collé à son mot en fin de ligne. */
export const plural = (n: number, word: string, many = `${word}s`) => `${n}${NBSP}${n > 1 ? many : word}`
/** « 6 exercices · 18 séries » */
export const sessionSummary = (s: ProgramSession) =>
  `${plural(s.exercises.length, 'exercice')} · ${plural(s.exercises.reduce((sum, e) => sum + e.sets, 0), 'série')}`
/** « 4 déc. », « 1er déc. », avec l'année si ce n'est pas celle de `now`. */
export function shortDate(iso: string, now: Date): string {
  const d = new Date(iso)
  const text = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) })
  return text.replace(/^1(?=\s)/, '1er')
}

/** « 1er décembre », « 9 décembre », avec l'année si ce n'est pas celle de `now`. */
export function longDate(iso: string, now: Date): string {
  const d = new Date(iso)
  const day = d.getDate() === 1 ? '1er' : String(d.getDate())
  return `${day} ${d.toLocaleDateString('fr-FR', { month: 'long' })}${d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`}`
}

/** 90 → « 1 min 30 s », 45 → « 45 s » */
export function formatSeconds(total: number): string {
  if (total < 60) return `${total} s`
  const m = Math.floor(total / 60)
  const s = total % 60
  return s ? `${m} min ${s} s` : `${m} min`
}

const num = (n: number | undefined) => (n ?? 0).toLocaleString('fr-FR', { maximumFractionDigits: 2, useGrouping: false })

/** « 62,5 kg × 10 », « 12 rép. », « 45 s » */
export function formatSet(mode: LogMode, set: Omit<WorkoutSet, 'at'>): string {
  if (mode === 'poids') return `${num(set.weight)}${NBSP}kg × ${set.reps ?? 0}`
  if (mode === 'reps') return `${set.reps ?? 0}${NBSP}rép.`
  return formatSeconds(set.seconds ?? 0)
}

/** « 60 kg × 10 · 10 · 9 » quand le poids ne change pas, sinon chaque série. */
export function formatSets(mode: LogMode, sets: Omit<WorkoutSet, 'at'>[]): string {
  if (mode === 'poids' && sets.length > 1 && sets.every((s) => s.weight === sets[0].weight))
    return `${num(sets[0].weight)}${NBSP}kg × ${sets.map((s) => s.reps ?? 0).join(' · ')}`
  if (mode === 'reps' && sets.length > 1) return `${sets.map((s) => s.reps ?? 0).join(' · ')}${NBSP}rép.`
  return sets.map((s) => formatSet(mode, s)).join(' · ')
}

/** « 52 min », « 1 h 05 » */
export const formatMinutes = (minutes: number): string =>
  minutes < 60 ? `${minutes}${NBSP}min` : `${Math.floor(minutes / 60)}${NBSP}h${NBSP}${String(minutes % 60).padStart(2, '0')}`

/** Durée d'une séance : « 52 min », « 1 h 05 » */
export const formatElapsed = (startIso: string, endIso: string): string =>
  formatMinutes(Math.max(0, Math.round((Date.parse(endIso) - Date.parse(startIso)) / 60000)))
