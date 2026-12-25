import { ROUTES } from '../app/router'
import { formatDuration, goalLine, kmNumber } from '../running/format'
import { BeatenRecords, OutingDone, kmWeekOf, useOuting } from '../running/OutingDone'
import { fmt, formatMeters } from '../workout/format'
import { RIDE_RECORD_NAMES, formatRideRecord, speedNumber } from './format'
import { NewSummit } from './NewSummit'
import { ClimbCard } from './Peak'
import { climbing, rideRecords, speedOf } from './rides'

/** Bilan d'une sortie. `nouveau` : elle vient d'être notée, avec la fête d'un sommet franchi. */
export function RideDonePage({ params }: { params: URLSearchParams }) {
  const done = useOuting(params, ROUTES.riding, ({ rides, rideGoal }) => ({ outings: rides, goal: rideGoal }))
  if (!done) return <main className="page bike-theme" aria-busy="true" />
  const { outing: ride, outings: rides, others, isToday, day } = done
  const { meters, goalKm, week } = kmWeekOf(done)
  const climb = climbing(rides)
  const summits = climb.reached - climbing(others).reached
  return (
    <OutingDone
      done={done}
      theme="bike-theme"
      form={ROUTES.rideForm}
      words={{ saved: 'Sortie enregistrée', of: 'Sortie du', yours: 'Ta sortie' }}
      stats={[
        [kmNumber(ride.meters), 'km'],
        [formatDuration(ride.seconds), 'durée'],
        [speedNumber(speedOf(ride)), 'km/h'],
        ...(ride.climb ? [[fmt(ride.climb), 'm grimpés'] as [string, string]] : []),
      ]}
      week={{ ...week, won: meters >= goalKm * 1000, text: goalLine(meters, goalKm) }}
      party={summits > 0 && ((close) => <NewSummit climb={climb} count={summits} onClose={close} />)}
    >
      {ride.climb ? (
        <section className="card xp-card" aria-label="Mètres grimpés">
          <div className="xp-head">
            <span>{isToday ? 'Grimpé aujourd’hui' : `Grimpé le ${day}`}</span>
            <strong className="xp-total">{`+${formatMeters(ride.climb)}`}</strong>
          </div>
        </section>
      ) : (
        <p className="muted small">Sans dénivelé, cette sortie compte pour tes kilomètres mais ne te fait pas monter.</p>
      )}
      <ClimbCard climb={climb} />
      <BeatenRecords records={rideRecords(rides).beaten.get(ride.id)!} names={RIDE_RECORD_NAMES} format={formatRideRecord} />
    </OutingDone>
  )
}
