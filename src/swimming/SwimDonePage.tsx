import { ROUTES } from '../app/router'
import { formatDuration } from '../running/format'
import { BeatenRecords, OutingDone, kmWeekOf, useOuting } from '../running/OutingDone'
import { KmXpCard } from '../running/XpCard'
import { fmt, formatMeters } from '../workout/format'
import { NewRank } from '../workout/NewRank'
import { rankOf } from '../workout/progress'
import { RankCard } from '../workout/RankCard'
import { SWIM_RECORD_NAMES, formatSwimRecord, swimBonusLine } from './format'
import { MIN_COUNTED_SWIM, paceOf100, swimProgress, swimWeekBonus } from './swims'

/** Bilan d'une séance. `nouveau` : elle vient d'être notée, avec la fête d'un nouvel échelon. */
export function SwimDonePage({ params }: { params: URLSearchParams }) {
  const done = useOuting(params, ROUTES.swimming, ({ swims, swimGoal }) => ({ outings: swims, goal: swimGoal }))
  if (!done) return <main className="page swim-theme" aria-busy="true" />
  const { outing: swim, outings: swims, others, isToday, day } = done
  const { meters, goalKm, week } = kmWeekOf(done)
  const { totalXp, rank, gains } = swimProgress(swims)
  const gain = gains.get(swim.id)!
  const before = rankOf(swimProgress(others).totalXp)
  const earned = swimWeekBonus(swims, swim.date)
  return (
    <OutingDone
      done={done}
      theme="swim-theme"
      form={ROUTES.swimForm}
      words={{ saved: 'Séance enregistrée', of: 'Séance du', yours: 'Ta séance' }}
      stats={[
        [fmt(swim.meters), 'm'],
        [formatDuration(swim.seconds), 'durée'],
        [formatDuration(paceOf100(swim)), 'aux 100 m'],
      ]}
      week={{ ...week, won: earned, text: swimBonusLine(meters, goalKm, earned) }}
      party={rank > before && ((close) => <NewRank sport="natation" rank={rank} xp={totalXp} onClose={close} />)}
    >
      <KmXpCard title={isToday ? 'Gagné aujourd’hui' : `Gagné le ${day}`} outing={swim} gain={gain} one="séance" tooShort={swim.meters < MIN_COUNTED_SWIM && formatMeters(MIN_COUNTED_SWIM)} />
      <BeatenRecords records={gain.records} names={SWIM_RECORD_NAMES} format={formatSwimRecord} />
      <RankCard sport="natation" xp={totalXp} />
    </OutingDone>
  )
}
