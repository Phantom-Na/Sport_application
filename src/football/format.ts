import { ROUTES } from '../app/router'
import type { Football } from '../db/types'
import { NBSP } from '../lib/text'
import type { Week } from '../running/WeekLine'
import { fmt, plural } from '../workout/format'
import { FOOTBALL_RANK_XP, WEEK_XP, rankOf } from '../workout/progress'

type Match = NonNullable<Football['match']>

/** « 3 – 1 », « nous » devant. */
export const scoreText = ({ us, them }: Match) => `${us}${NBSP}–${NBSP}${them}`
/** « gagné », « nul », « perdu » */
export const outcome = ({ us, them }: Match) => (us > them ? 'gagné' : us < them ? 'perdu' : 'nul')
/** « gagné 3 – 1 » */
export const resultText = (m: Match) => `${outcome(m)} ${scoreText(m)}`
/** « Gagné 3 – 1 » ou « Entraînement » */
export function footballTitle({ match }: Pick<Football, 'match'>): string {
  if (!match) return 'Entraînement'
  const text = resultText(match)
  return text[0].toUpperCase() + text.slice(1)
}

/** « 90 min » */
export const playedText = (minutes: number) => `${minutes}${NBSP}min`
/** Ce qui précède, puis « · 1 but, 1 passe » s'il y en a. */
function withMine(text: string, { match }: Pick<Football, 'match'>): string {
  const mine = [match?.goals ? plural(match.goals, 'but') : '', match?.assists ? plural(match.assists, 'passe') : ''].filter(Boolean).join(', ')
  return mine ? `${text} · ${mine}` : text
}
/** « 90 min · 1 but, 1 passe » */
export const footballFacts = (f: Pick<Football, 'minutes' | 'match'>) => withMine(playedText(f.minutes), f)
/** « Gagné 3 – 1 · 1 but, 1 passe » */
export const footballNote = (f: Pick<Football, 'match'>) => withMine(footballTitle(f), f)

/** Une semaine comptée en jours joués. */
export const footballWeek = (days: number, goal: number): Week => ({ done: plural(days, 'séance'), goal, unit: goal > 1 ? 'séances' : 'séance', percent: (days * 100) / goal })

/** Ce qui manque pour le bonus de la semaine ; il dépend de l'objectif en vigueur à chaque séance. */
export function footballWeekText(days: number, goal: number, earned: boolean): string {
  const bonus = `(+${WEEK_XP}${NBSP}XP)`
  if (earned) return `Bonus de la semaine gagné ${bonus}`
  return days < goal ? `Match ou entraînement${NBSP}: encore ${goal - days} pour ton objectif ${bonus}` : `Le bonus de la semaine ${bonus} viendra avec ta prochaine séance`
}

/** « 2 240 XP · prochain à 2 600 » */
export function nextRankText(xp: number): string {
  const next = FOOTBALL_RANK_XP[rankOf(xp, FOOTBALL_RANK_XP) + 1]
  return `${fmt(xp)}${NBSP}XP · ${next === undefined ? 'échelon maximal' : `prochain à ${fmt(next)}`}`
}

/** Le bilan d'une séance ; `from` : l'écran où revenir. */
export const footballHref = (id: string, from: string) => `#${ROUTES.footballDone}?id=${id}&retour=${encodeURIComponent(from)}`
