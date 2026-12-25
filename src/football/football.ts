import type { Football } from '../db/types'
import { weekStartKey } from '../lib/dates'
import { NBSP } from '../lib/text'
import { runsInOrder, startOf } from '../running/runs'
import { FOOTBALL_RANK_XP, SESSION_XP, WEEK_XP, climb, type Climb } from '../workout/progress'
import type { FootballInput } from './footballRepo'

/** Pour chaque but et chaque passe décisive. */
export const GOAL_XP = 10
const MAX_MINUTES = 240
const MAX_SCORE = 99

export interface FootballGain {
  /** Elle rapporte les 100 XP : la première de sa journée. */
  counted: boolean
  weekBonus: boolean
  xp: number
}

/** Ce que chaque séance rapporte, dans l'ordre des départs. */
export function footballGains(list: Football[]): Map<string, FootballGain> {
  const gains = new Map<string, FootballGain>()
  const days = new Set<string>()
  const weeks = new Map<string, number>()
  const bonusWeeks = new Set<string>()
  for (const f of runsInOrder(list)) {
    const counted = !days.has(f.date)
    days.add(f.date)
    const week = weekStartKey(f.date)
    const played = (weeks.get(week) ?? 0) + (counted ? 1 : 0)
    weeks.set(week, played)
    const weekBonus = played >= f.weeklyGoal && !bonusWeeks.has(week)
    if (weekBonus) bonusWeeks.add(week)
    const xp = (counted ? SESSION_XP : 0) + (weekBonus ? WEEK_XP : 0) + GOAL_XP * ((f.match?.goals ?? 0) + (f.match?.assists ?? 0))
    gains.set(f.id, { counted, weekBonus, xp })
  }
  return gains
}

/** L'expérience et l'échelon du football, à part de ceux des autres sports. */
export function footballProgress(list: Football[]): Climb & { gains: Map<string, FootballGain>; matches: number; trainings: number } {
  const gains = footballGains(list)
  const steps = runsInOrder(list).map((f) => ({ at: startOf(f).toISOString(), xp: gains.get(f.id)!.xp }))
  const matches = list.filter((f) => f.match).length
  return { ...climb(steps, FOOTBALL_RANK_XP), gains, matches, trainings: list.length - matches }
}

/** Jours joués dans la semaine (lundi–dimanche) du jour donné. */
export function daysPlayed(list: Football[], dateKey: string): number {
  const week = weekStartKey(dateKey)
  return new Set(list.filter((f) => weekStartKey(f.date) === week).map((f) => f.date)).size
}

/** Le bonus de la semaine du jour donné a-t-il été gagné ? */
export function weekBonusWon(list: Football[], dateKey: string): boolean {
  const week = weekStartKey(dateKey)
  const gains = footballGains(list)
  return list.some((f) => weekStartKey(f.date) === week && gains.get(f.id)!.weekBonus)
}

/** Les matchs de la saison en cours, du 1er juillet au 30 juin. */
export function seasonStats(list: Football[], today: string) {
  const year = Number(today.slice(0, 4)) - (today.slice(5) < '07-01' ? 1 : 0)
  const matches = list.flatMap((f) => (f.match && f.date >= `${year}-07-01` && f.date < `${year + 1}-07-01` ? [f.match] : []))
  return {
    name: `${year}-${year + 1}`,
    matches: matches.length,
    wins: matches.filter((m) => m.us > m.them).length,
    goals: matches.reduce((n, m) => n + m.goals, 0),
    assists: matches.reduce((n, m) => n + m.assists, 0),
  }
}

/** Pourquoi une séance ne peut pas être enregistrée, ou `null`. */
export function footballProblem({ minutes, match, date, time }: FootballInput, now: Date): string | null {
  if (minutes > MAX_MINUTES) return `Le temps de jeu est limité à ${MAX_MINUTES}${NBSP}min.`
  if (match && Math.max(match.us, match.them) > MAX_SCORE) return `Un score va jusqu’à ${MAX_SCORE}.`
  // Un but de l'équipe est le sien, ou vient de sa passe : jamais les deux.
  if (match && match.goals + match.assists > match.us) return 'Tes buts et tes passes dépassent les buts de ton équipe.'
  if (startOf({ date, time }) > now) return 'Le départ est dans le futur.'
  return null
}
