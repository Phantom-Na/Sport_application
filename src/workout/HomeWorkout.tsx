import { ROUTES, navigate } from '../app/router'
import type { ProgramSession, Workout } from '../db/types'
import { NBSP } from '../lib/text'
import { useInFlight } from '../lib/useInFlight'
import { plural, sessionSummary } from './format'
import { doneSets, type WorkoutGain } from './progress'
import { startSession } from './startSession'

/** Haltère, à droite des tuiles de séance. */
function Dumbbell() {
  return (
    <svg className="hero-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
    </svg>
  )
}

export function NextWorkoutTile({ session }: { session: ProgramSession }) {
  const [busy, run] = useInFlight()
  return (
    <section className="tile hero">
      <div className="hero-head">
        <div>
          <h2>{session.name}</h2>
          <p>{sessionSummary(session)}</p>
        </div>
        <Dumbbell />
      </div>
      <button className="hero-button" disabled={busy} onClick={() => run(() => startSession(session))}>
        Commencer
      </button>
    </section>
  )
}

export function RunningWorkoutTile({ workout }: { workout: Workout }) {
  return (
    <section className="tile hero">
      <div className="hero-head">
        <div>
          <h2>{workout.name}</h2>
          <p>Séance en cours</p>
        </div>
        <Dumbbell />
      </div>
      <button className="hero-button" onClick={() => navigate(ROUTES.workout)}>
        Reprendre la séance
      </button>
    </section>
  )
}

/** Séance finie : elle rouvre son résumé ; `from` est l'écran où revenir. */
export function DoneWorkoutTile({ workout, gain, from }: { workout: Workout; gain: WorkoutGain | undefined; from: string }) {
  const details = [
    plural(doneSets(workout), 'série'),
    workout.status === 'incomplete' ? 'incomplète' : '',
    gain?.records.length ? plural(gain.records.length, 'record') : '',
  ].filter(Boolean)
  return (
    <a className="tile done-workout" href={`#${ROUTES.workout}?fin=${workout.id}&retour=${encodeURIComponent(from)}`}>
      <span className="done-text">
        <strong>{workout.name}</strong>
        <span className="muted small">{details.join(' · ')}</span>
      </span>
      {!!gain?.xp && <span className="done-xp">{`+${gain.xp}${NBSP}XP`}</span>}
    </a>
  )
}

export function GoalReachedTile() {
  return (
    <a className="tile thin goal-reached" href={`#${ROUTES.myProgramme}`}>
      <span>Objectif de la semaine atteint</span>
      <span aria-hidden="true">›</span>
    </a>
  )
}
