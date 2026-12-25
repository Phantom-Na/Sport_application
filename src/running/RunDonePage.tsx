import { ROUTES } from '../app/router'
import type { Run } from '../db/types'
import { NBSP } from '../lib/text'
import { NewRank } from '../workout/NewRank'
import { RECORD_XP, SESSION_XP, WEEK_XP, rankOf } from '../workout/progress'
import { RankCard } from '../workout/RankCard'
import { RECORD_NAMES, bonusLine, formatDuration, formatPace, formatRecord, kmNumber } from './format'
import { BeatenRecords, OutingDone, kmWeekOf, useOuting } from './OutingDone'
import { XpCard } from './XpCard'
import { MIN_COUNTED_METERS, runProgress, weekBonus, type RunGain } from './runs'

/** Pourquoi une course ne rapporte pas les 100 XP. */
const notCounted = (run: Run) =>
  run.meters < MIN_COUNTED_METERS
    ? 'Les 100 XP viennent à partir de 1 km : celle-ci compte pour tes kilomètres.'
    : 'Une course est déjà comptée ce jour-là : celle-ci compte pour tes kilomètres et tes records, mais pas pour les 100 XP.'

/** Ce que la course a rapporté, ligne par ligne. */
const gainLines = (run: Run, { counted, records, weekBonus }: RunGain): [string, number][] => [
  ...(counted ? [['Course terminée', SESSION_XP] as [string, number]] : []),
  ...(records.length > 0 ? [[records.length > 1 ? `${records.length} records battus` : '1 record battu', RECORD_XP * records.length] as [string, number]] : []),
  ...(weekBonus ? [[`Objectif de la semaine${NBSP}: ${run.weeklyGoalKm}${NBSP}km`, WEEK_XP] as [string, number]] : []),
]

/** Bilan d'une course. `nouveau` : elle vient d'être notée, avec la fête d'un nouvel échelon. */
export function RunDonePage({ params }: { params: URLSearchParams }) {
  const done = useOuting(params, ROUTES.running, ({ runs, runGoal }) => ({ outings: runs, goal: runGoal }))
  if (!done) return <main className="page run-theme" aria-busy="true" />
  const { outing: run, outings: runs, others, isToday, day } = done
  const { meters, goalKm, week } = kmWeekOf(done)
  const { totalXp, rank, gains } = runProgress(runs)
  const gain = gains.get(run.id)!
  const before = rankOf(runProgress(others).totalXp)
  const earned = weekBonus(runs, run.date)
  return (
    <OutingDone
      done={done}
      theme="run-theme"
      form={ROUTES.runForm}
      words={{ saved: 'Course enregistrée', of: 'Course du', yours: 'Ta course' }}
      stats={[
        [kmNumber(run.meters), 'km'],
        [formatDuration(run.seconds), 'durée'],
        [formatPace(run).split(NBSP)[0], 'par km'],
      ]}
      week={{ ...week, won: earned, text: bonusLine(meters, goalKm, earned) }}
      party={rank > before && ((close) => <NewRank sport="course" rank={rank} xp={totalXp} onClose={close} />)}
    >
      <XpCard title={isToday ? 'Gagné aujourd’hui' : `Gagné le ${day}`} xp={gain.xp} note={gain.counted ? undefined : notCounted(run)} lines={gainLines(run, gain)} />
      <BeatenRecords records={gain.records} names={RECORD_NAMES} format={formatRecord} />
      <RankCard sport="course" xp={totalXp} />
    </OutingDone>
  )
}
