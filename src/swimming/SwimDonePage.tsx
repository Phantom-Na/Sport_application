import { ROUTES } from '../app/router'
import { formatDuration, goalLine } from '../running/format'
import { BeatenRecords, OutingDone, kmWeekOf, useOuting } from '../running/OutingDone'
import { fmt } from '../workout/format'
import { SWIM_RECORD_NAMES, formatLeft, formatSwimRecord } from './format'
import { NewCrossing } from './NewCrossing'
import { CrossingCard } from './Strait'
import { crossing, paceOf100, swimRecords } from './swims'

/** Bilan d'une séance. `nouveau` : elle vient d'être notée, avec la fête d'une traversée finie. */
export function SwimDonePage({ params }: { params: URLSearchParams }) {
  const done = useOuting(params, ROUTES.swimming, ({ swims, swimGoal }) => ({ outings: swims, goal: swimGoal }))
  if (!done) return <main className="page swim-theme" aria-busy="true" />
  const { outing: swim, outings: swims, others } = done
  const { meters, goalKm, week } = kmWeekOf(done)
  const stages = crossing(swims)
  const crossings = stages.reached - crossing(others).reached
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
      week={{ ...week, won: meters >= goalKm * 1000, text: goalLine(meters, goalKm, formatLeft) }}
      party={crossings > 0 && ((close) => <NewCrossing stages={stages} count={crossings} onClose={close} />)}
    >
      <CrossingCard stages={stages} />
      <BeatenRecords records={swimRecords(swims).beaten.get(swim.id)!} names={SWIM_RECORD_NAMES} format={formatSwimRecord} />
    </OutingDone>
  )
}
