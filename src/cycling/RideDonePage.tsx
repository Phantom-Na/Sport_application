import { useEffect } from 'react'
import { safeReturn } from '../app/nav'
import { ROUTES, navigate, replaceWith } from '../app/router'
import { toLocalDateKey, weekStartKey } from '../lib/dates'
import { useNow } from '../lib/useNow'
import { formatDuration, kmNumber } from '../running/format'
import { weekMeters } from '../running/runs'
import { WeekLine } from '../running/WeekLine'
import { useCelebrated } from '../workout/Celebration'
import { fmt, longDate } from '../workout/format'
import { useProgramData } from '../workout/useProgramData'
import { RIDE_RECORD_NAMES, formatClimb, formatRideRecord, speedNumber, weekLine } from './format'
import { NewSummit } from './NewSummit'
import { ClimbCard } from './Peak'
import { climbing, rideRecords, speedOf } from './rides'

/** Bilan d'une sortie. `nouveau` : elle vient d'être notée, avec la fête d'un sommet franchi. */
export function RideDonePage({ params }: { params: URLSearchParams }) {
  const data = useProgramData()
  const now = useNow()
  const [celebrated, close] = useCelebrated()
  const id = params.get('id')
  const fresh = params.has('nouveau')
  const back = safeReturn(params.get('retour'), ROUTES.riding)
  const ride = data?.rides.find((r) => r.id === id)
  // Le retour en arrière après une suppression repasse par ici : il n'y a plus rien à montrer.
  const gone = !!data && !ride
  useEffect(() => {
    if (gone) replaceWith(back)
  }, [gone, back])
  if (!data || !ride) return <main className="page bike-theme" aria-busy="true" />

  const { rides, rideGoal } = data
  const climb = climbing(rides)
  const summits = climb.reached - climbing(rides.filter((r) => r !== ride)).reached
  const records = rideRecords(rides).beaten.get(ride.id)!
  const today = toLocalDateKey(now)
  const day = longDate(`${ride.date}T12:00:00`, now)
  const thisWeek = weekStartKey(ride.date) === weekStartKey(today)
  const meters = weekMeters(rides, ride.date)
  const goal = thisWeek ? rideGoal : ride.weeklyGoalKm
  const reached = meters >= goal * 1000
  const stats = [
    [kmNumber(ride.meters), 'km'],
    [formatDuration(ride.seconds), 'durée'],
    [speedNumber(speedOf(ride)), 'km/h'],
    ...(ride.climb ? [[fmt(ride.climb), 'm grimpés']] : []),
  ]

  return (
    <main className="page summary-page bike-theme">
      <div className="summary-head">
        {fresh && <p className="label">Bravo !</p>}
        <h1 className="summary-title">{fresh ? 'Sortie enregistrée' : `Sortie du ${day}`}</h1>
        {ride.feeling && <p className="muted">{`Ressenti : ${ride.feeling}`}</p>}
      </div>
      <section className={`card run-stats${stats.length > 3 ? ' four' : ''}`} role="group" aria-label="Ta sortie">
        {stats.map(([value, unit]) => (
          <span key={unit}><strong>{value}</strong><span className="muted small">{unit}</span></span>
        ))}
      </section>
      {ride.climb ? (
        <section className="card xp-card" aria-label="Mètres grimpés">
          <div className="xp-head">
            <span>{ride.date === today ? 'Grimpé aujourd’hui' : `Grimpé le ${day}`}</span>
            <strong className="xp-total">{`+${formatClimb(ride.climb)}`}</strong>
          </div>
        </section>
      ) : (
        <p className="muted small">Sans dénivelé, cette sortie compte pour tes kilomètres mais ne te fait pas monter.</p>
      )}
      <ClimbCard climb={climb} />
      {records.length > 0 && (
        <ul className="records" aria-label="Records battus">
          {records.map(({ kind, value, previous }) => (
            <li key={kind}>
              <span>{RIDE_RECORD_NAMES[kind]}</span>
              <strong>{formatRideRecord(kind, value)}</strong>
              <span>{`avant : ${formatRideRecord(kind, previous)}`}</span>
            </li>
          ))}
        </ul>
      )}
      <section className="card" aria-label="Ta semaine">
        <WeekLine meters={meters} goalKm={goal} when={thisWeek ? 'cette semaine' : 'cette semaine-là'} />
        {(thisWeek || reached) && <p className={`small ${reached ? 'gold-text' : 'muted'}`}>{weekLine(meters, goal)}</p>}
      </section>
      <button type="button" className="primary wide" onClick={() => navigate(back)}>{fresh ? 'Terminer' : 'Retour'}</button>
      <a className="button-link ghost" href={`#${ROUTES.rideForm}?id=${ride.id}&retour=${encodeURIComponent(back)}`}>Modifier</a>
      {fresh && summits > 0 && !celebrated && <NewSummit climb={climb} count={summits} onClose={close} />}
    </main>
  )
}
