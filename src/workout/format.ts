import type { ProgramSession } from '../db/types'

/** 7 640 → « 7 640 » (espace fine insécable, comme l'iPhone). */
export const fmt = (n: number) => n.toLocaleString('fr-FR')
export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n > 1 ? many : word}`
/** « 6 exercices · 18 séries » */
export const sessionSummary = (s: ProgramSession) =>
  `${plural(s.exercises.length, 'exercice')} · ${plural(s.exercises.reduce((sum, e) => sum + e.sets, 0), 'série')}`
/** « 4 déc. », avec l'année si ce n'est pas celle de `now`. */
export function shortDate(iso: string, now: Date): string {
  const d = new Date(iso)
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) })
}
