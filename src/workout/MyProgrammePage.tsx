import { useState } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES, navigate } from '../app/router'
import type { ProgramSession } from '../db/types'
import { lastDoneLabel, nextSession } from './cycle'
import { plural, sessionSummary } from './format'
import { setWeeklyGoal } from './programRepo'
import { computeProgress, weekBonusEarned, weekSessions } from './progress'
import { RankCard } from './RankCard'
import { useProgramData, type ProgramData } from './useProgramData'
import { startWorkout } from './workoutRepo'

async function start(session: ProgramSession) {
  try {
    await startWorkout(session, new Date())
  } catch {
    // Une séance est déjà en cours (autre onglet) : on la reprend.
  }
  navigate(ROUTES.workout)
}

/** Ce que la carte dit du bonus : il dépend de l'objectif en vigueur au moment de chaque séance, pas seulement de celui d'aujourd'hui. */
function bonusLine(done: number, goal: number, earned: boolean): string {
  if (earned) return 'Bonus de la semaine gagné (+100 XP)'
  // Objectif baissé après coup : la prochaine séance comptée déclenchera le bonus.
  if (done >= goal) return 'Le bonus de la semaine (+100 XP) viendra avec ta prochaine séance complète (une par jour)'
  return `Encore ${plural(goal - done, 'séance')} pour le bonus de la semaine (+100 XP)`
}

function WeekCard({ done, goal, earned }: { done: number; goal: number; earned: boolean }) {
  return (
    <section className="card" aria-labelledby="week-title">
      <h2 className="label" id="week-title">Cette semaine</h2>
      <div className="week-row">
        <span className="week-dots" aria-hidden="true">
          {Array.from({ length: Math.max(goal, done) }, (_, i) => (
            <i key={i} className={i < done ? 'on' : undefined}>{i < done ? '✓' : ''}</i>
          ))}
        </span>
        <strong className="week-count">{`${done} / ${goal}`}</strong>
      </div>
      <p className="muted small">{bonusLine(done, goal, earned)}</p>
      <div className="goal-row">
        <span className="small">{`Objectif : ${plural(goal, 'séance')} par semaine`}</span>
        <span className="mini-stepper">
          <button type="button" aria-label="Baisser l'objectif" disabled={goal <= 1} onClick={() => setWeeklyGoal(goal - 1)}>−</button>
          <button type="button" aria-label="Augmenter l'objectif" disabled={goal >= 7} onClick={() => setWeeklyGoal(goal + 1)}>+</button>
        </span>
      </div>
    </section>
  )
}

/** Mon programme (maquette 1) : échelon, semaine, prochaine séance et cycle. */
export function MyProgrammePage() {
  const data = useProgramData()
  return (
    <main className="page" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.programme} />
      <PageHeader title="Mon programme" from={ROUTES.myProgramme} />
      {data && <MyProgrammeBody data={data} />}
    </main>
  )
}

function MyProgrammeBody({ data }: { data: ProgramData }) {
  const [chosen, setChosen] = useState<string>()
  const now = new Date()
  const progress = computeProgress(data.workouts)
  const running = data.workouts.find((w) => w.status === 'en-cours')
  const next = nextSession(data.sessions, data.workouts)

  if (data.sessions.length === 0)
    return (
      <>
        <RankCard xp={progress.totalXp} link />
        <section className="card">
          <p>Ton programme est la suite de séances que tu enchaînes, dans l'ordre, à ton rythme. Chaque séance terminée te rapporte de l'expérience.</p>
          <a className="button-link primary" href={`#${ROUTES.myProgrammeEdit}`}>Crée ta première séance</a>
        </section>
      </>
    )

  return (
    <>
      <RankCard xp={progress.totalXp} link />
      <WeekCard done={weekSessions(data.workouts, now)} goal={data.goal} earned={weekBonusEarned(data.workouts, now)} />
      {running ? (
        <section className="card" aria-labelledby="running-title">
          <h2 className="label" id="running-title">Séance en cours</h2>
          <p className="session-title">{running.name}</p>
          <button type="button" className="primary wide" onClick={() => navigate(ROUTES.workout)}>Reprendre la séance</button>
        </section>
      ) : (
        next && (
          <section className="card" aria-labelledby="next-title">
            <h2 className="label" id="next-title">Prochaine séance</h2>
            <p className="session-title">{next.name}</p>
            <p className="muted small">{sessionSummary(next)}</p>
            <button type="button" className="primary wide" onClick={() => start(next)}>Commencer</button>
          </section>
        )
      )}
      <h2 className="section-title" id="cycle-title">Ton cycle</h2>
      <ul className="card cycle-list" aria-labelledby="cycle-title">
        {data.sessions.map((s, i) => {
          const done = lastDoneLabel(s.id, data.workouts, now)
          const isNext = s.id === next?.id
          const open = chosen === s.id && !running && s.exercises.length > 0
          return (
            <li key={s.id}>
              <button type="button" className="cycle-item" aria-expanded={open} onClick={() => setChosen(open ? undefined : s.id)}>
                <span className={`cycle-num${isNext ? ' next' : ''}`}>{i + 1}</span>
                <span className="cycle-text">
                  <strong>{s.name}</strong>
                  <span className="muted small">{s.exercises.length > 0 ? sessionSummary(s) : 'Aucun exercice'}</span>
                </span>
                {isNext ? <span className="pill">Prochaine</span> : done && <span className="pill soft">{done.label + (done.incomplete ? ' (incomplète)' : '')}</span>}
              </button>
              {open && (
                <button type="button" className="primary wide" onClick={() => start(s)}>Commencer cette séance</button>
              )}
            </li>
          )
        })}
      </ul>
      <a className="button-link ghost" href={`#${ROUTES.myProgrammeEdit}`}>Modifier le programme</a>
    </>
  )
}
