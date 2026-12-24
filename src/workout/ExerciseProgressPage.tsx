import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { formatSet, formatSets, longDate, shortDate } from './format'
import { LoadChart } from './LoadChart'
import { exerciseProgressList, formatDelta, formatPercent, formatValue, type ExerciseProgress } from './loadProgress'
import { customNames, useProgramData } from './useProgramData'
import { NBSP } from '../lib/text'

/** Termine la phrase par un point, sans doubler celui de « rép. ». */
const sentence = (text: string) => (text.endsWith('.') ? text : `${text}.`)

/** Détail de la progression d'un exercice dans un mode : phrases, courbe, record et séances. */
export function ExerciseProgressPage({ id, mode }: { id: string; mode: string | null }) {
  const data = useProgramData()
  const progress = data ? exerciseProgressList(data.workouts, customNames(data)).find((p) => p.exerciseId === id && p.mode === mode) : undefined
  const from = `${ROUTES.progressionExercise}?id=${encodeURIComponent(id)}&mode=${mode ?? ''}`
  return (
    <main className="page" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.progression} />
      {data && (
        <>
          <PageHeader title={progress?.name ?? 'Progression'} from={from} />
          {progress ? <Detail progress={progress} /> : <p className="card">Pas de séance enregistrée pour cet exercice.</p>}
        </>
      )}
    </main>
  )
}

function Detail({ progress: p }: { progress: ExerciseProgress }) {
  const now = new Date()
  const value = (v: number) => formatValue(p.mode, v)
  const percent = formatPercent(p.start, p.delta)
  const change = p.delta === 0 ? 'stable' : `${formatDelta(p.mode, p.delta)}${percent ? ` (${percent})` : ''}`
  return (
    <>
      <section className="card">
        <p>{`Tu as commencé à ${value(p.start)} le ${longDate(p.points[0].at, now)}.`}</p>
        {p.points.length === 1 ? (
          <p className="muted">Refais-le une fois pour voir ta progression.</p>
        ) : (
          <p>{sentence(`Tu es maintenant à ${value(p.current)}${NBSP}: ${change}`)}</p>
        )}
      </section>
      {p.points.length > 1 && (
        <section className="card">
          <LoadChart progress={p} />
        </section>
      )}
      <p className="card">{`Record${NBSP}: ${formatSet(p.mode, p.best)}`}</p>
      <h2 className="label">Séances</h2>
      <ol className="card session-history" aria-label="Séances">
        {[...p.points].reverse().map((s) => (
          <li key={s.workoutId}>
            <span className="muted">{shortDate(s.at, now)}</span>
            <span>{formatSets(p.mode, s.sets)}</span>
          </li>
        ))}
      </ol>
    </>
  )
}
