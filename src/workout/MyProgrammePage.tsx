import { useState } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { useNow } from '../lib/useNow'
import { WEEKDAYS, lastDoneLabel, nextSession } from './cycle'
import { plural, sessionSummary } from './format'
import { setWeeklyGoal } from './programRepo'
import { weekBonusEarned, weekDays } from './progress'
import { useProgramData, type ProgramData } from './useProgramData'
import { startSession } from './startSession'
import { NextWorkoutTile, RunningWorkoutTile } from './WorkoutTiles'

/** Ce que la carte dit du bonus : il dépend de l'objectif en vigueur au moment de chaque séance, pas seulement de celui d'aujourd'hui. */
function bonusLine(done: number, goal: number, earned: boolean): string {
  if (earned) return 'Bonus de la semaine gagné (+100\u00a0XP)'
  // Objectif baissé après coup : la prochaine séance comptée déclenchera le bonus.
  if (done >= goal) return 'Le bonus de la semaine (+100\u00a0XP) viendra avec ta prochaine séance complète (une par jour)'
  return `Encore ${plural(goal - done, 'séance')} pour le bonus de la semaine (+100\u00a0XP)`
}

/** La semaine jour par jour (rempli = séance comptée, contour = aujourd'hui), le bonus et l'objectif. */
function WeekCard({ days, goal, earned }: { days: ReturnType<typeof weekDays>; goal: number; earned: boolean }) {
  const done = days.filter((d) => d.counted).length
  return (
    <section className="card" aria-labelledby="week-title">
      <ol className="week-days" aria-label="Ta semaine">
        {days.map(({ key, counted, today }, i) => {
          const name = WEEKDAYS[(i + 1) % 7]
          const n = Number(key.slice(8))
          return (
            <li key={key} className={[counted && 'on', today && 'today'].filter(Boolean).join(' ') || undefined}>
              <span aria-hidden="true">{name[0].toUpperCase()}</span>
              <strong aria-hidden="true">{n}</strong>
              <span className="sr-only">{`${name} ${n}${today ? ', aujourd’hui' : ''}${counted ? ' : séance faite' : ''}`}</span>
            </li>
          )
        })}
      </ol>
      <h2 className="week-title" id="week-title">{`${plural(done, 'séance')} sur ${goal} cette semaine`}</h2>
      <p className={`small ${earned ? 'gold-text' : 'muted'}`}>{bonusLine(done, goal, earned)}</p>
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

/** Mon programme : semaine, prochaine séance et cycle. */
export function MyProgrammePage() {
  const data = useProgramData()
  const now = useNow()
  return (
    <main className="page" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.strength} />
      <PageHeader title="Mon programme" from={ROUTES.myProgramme} />
      {data && <MyProgrammeBody data={data} now={now} />}
    </main>
  )
}

function MyProgrammeBody({ data, now }: { data: ProgramData; now: Date }) {
  const [chosen, setChosen] = useState<string>()
  const running = data.workouts.find((w) => w.status === 'en-cours')
  const next = nextSession(data.sessions, data.workouts)

  if (data.sessions.length === 0)
    return (
      <section className="card">
        <p>Ton programme est la suite de séances que tu enchaînes, dans l'ordre, à ton rythme. Chaque séance terminée te rapporte de l'expérience.</p>
        <a className="button-link primary" href={`#${ROUTES.myProgrammeEdit}`}>Crée ta première séance</a>
      </section>
    )

  return (
    <>
      <WeekCard days={weekDays(data.workouts, now)} goal={data.goal} earned={weekBonusEarned(data.workouts, now)} />
      {running ? <RunningWorkoutTile workout={running} /> : next && <NextWorkoutTile session={next} label="Prochaine séance" />}
      <h2 className="section-title" id="cycle-title">Ton cycle</h2>
      <ul className="cycle-list" aria-labelledby="cycle-title">
        {data.sessions.map((s, i) => {
          const done = lastDoneLabel(s.id, data.workouts, now)
          const isNext = s.id === next?.id
          const open = chosen === s.id && !running && s.exercises.length > 0
          return (
            <li key={s.id} className="tile">
              <button type="button" className="cycle-item" aria-expanded={open} onClick={() => setChosen(open ? undefined : s.id)}>
                <span className={`cycle-num${isNext ? ' next' : ''}`}>{i + 1}</span>
                <span className="cycle-text">
                  <strong>{s.name}</strong>
                  <span className="muted small">{s.exercises.length > 0 ? sessionSummary(s) : 'Aucun exercice'}</span>
                </span>
                {isNext ? <span className="pill">Prochaine</span> : done && <span className="pill soft">{done.label + (done.incomplete ? ' (incomplète)' : '')}</span>}
              </button>
              {open && (
                <button type="button" className="primary wide" onClick={() => startSession(s)}>Commencer cette séance</button>
              )}
            </li>
          )
        })}
      </ul>
      <a className="button-link ghost" href={`#${ROUTES.myProgrammeEdit}`}>Modifier le programme</a>
    </>
  )
}
