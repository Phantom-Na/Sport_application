import { ROUTES } from '../app/router'
import type { Football } from '../db/types'
import { NBSP } from '../lib/text'
import { OutingDone, useOuting } from '../running/OutingDone'
import { XpCard } from '../running/XpCard'
import { plural } from '../workout/format'
import { NewRank } from '../workout/NewRank'
import { SESSION_XP, WEEK_XP, rankOf } from '../workout/progress'
import { RankCard } from '../workout/RankCard'
import { GOAL_XP, daysPlayed, footballProgress, weekBonusWon, type FootballGain } from './football'
import { footballWeek, footballWeekText, outcome, scoreText } from './format'

const MATCH = { saved: 'Match enregistré', of: 'Match du', yours: 'Ton match' }
const TRAINING = { saved: 'Entraînement enregistré', of: 'Entraînement du', yours: 'Ton entraînement' }

/** Le score, le temps de jeu, ses buts et ses passes. */
const stats = ({ minutes, match }: Football): [string, string][] => [
  ...(match ? [[scoreText(match), outcome(match)] as [string, string]] : []),
  [String(minutes), 'min'],
  ...(match ? [[String(match.goals), match.goals > 1 ? 'buts' : 'but'], [String(match.assists), match.assists > 1 ? 'passes' : 'passe']] as [string, string][] : []),
]

/** Ce que la séance a rapporté, ligne par ligne. */
const gainLines = ({ match, weeklyGoal }: Football, { counted, weekBonus }: FootballGain): [string, number][] => [
  ...(counted ? [[match ? 'Match joué' : 'Entraînement fait', SESSION_XP] as [string, number]] : []),
  ...(match?.goals ? [[plural(match.goals, 'but'), GOAL_XP * match.goals] as [string, number]] : []),
  ...(match?.assists ? [[plural(match.assists, 'passe décisive', 'passes décisives'), GOAL_XP * match.assists] as [string, number]] : []),
  ...(weekBonus ? [[`Objectif de la semaine${NBSP}: ${plural(weeklyGoal, 'séance')}`, WEEK_XP] as [string, number]] : []),
]

const notCounted = ({ match }: Football) =>
  `Une séance est déjà comptée ce jour-là : celle-ci ne rapporte pas les 100${NBSP}XP${match?.goals || match?.assists ? ', mais tes buts et tes passes comptent.' : '.'}`

/** Bilan d'un match ou d'un entraînement. `nouveau` : il vient d'être noté, avec la fête d'un nouvel échelon. */
export function FootballDonePage({ params }: { params: URLSearchParams }) {
  const done = useOuting(params, ROUTES.football, ({ football, footballGoal }) => ({ outings: football, goal: footballGoal }))
  if (!done) return <main className="page foot-theme" aria-busy="true" />
  const { outing, outings, others, isToday, day, thisWeek } = done
  const { totalXp, rank, gains } = footballProgress(outings)
  const gain = gains.get(outing.id)!
  const before = rankOf(footballProgress(others).totalXp)
  const days = daysPlayed(outings, outing.date)
  const won = weekBonusWon(outings, outing.date)
  // Une semaine passée garde l'objectif d'alors.
  const goal = thisWeek ? done.goal : outing.weeklyGoal
  return (
    <OutingDone
      done={done}
      theme="foot-theme"
      form={ROUTES.footballForm}
      words={outing.match ? MATCH : TRAINING}
      stats={stats(outing)}
      week={{ ...footballWeek(days, goal), won, text: footballWeekText(days, goal, won) }}
      party={rank > before && ((close) => <NewRank sport="football" rank={rank} xp={totalXp} onClose={close} />)}
    >
      <XpCard title={isToday ? 'Gagné aujourd’hui' : `Gagné le ${day}`} xp={gain.xp} note={gain.counted ? undefined : notCounted(outing)} lines={gainLines(outing, gain)} />
      <RankCard sport="football" xp={totalXp} />
    </OutingDone>
  )
}
