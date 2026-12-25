import { ROUTES } from '../app/router'
import { NBSP } from '../lib/text'
import { NewRank } from '../workout/NewRank'
import { rankOf } from '../workout/progress'
import { RankCard } from '../workout/RankCard'
import { RECORD_NAMES, bonusLine, formatDuration, formatKm, formatPace, formatRecord, kmNumber } from './format'
import { BeatenRecords, OutingDone, kmWeekOf, useOuting } from './OutingDone'
import { KmXpCard } from './XpCard'
import { MIN_COUNTED_METERS, runProgress, weekBonus } from './runs'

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
      <KmXpCard title={isToday ? 'Gagné aujourd’hui' : `Gagné le ${day}`} outing={run} gain={gain} one="course" tooShort={run.meters < MIN_COUNTED_METERS && formatKm(MIN_COUNTED_METERS)} />
      <BeatenRecords records={gain.records} names={RECORD_NAMES} format={formatRecord} />
      <RankCard sport="course" xp={totalXp} />
    </OutingDone>
  )
}
