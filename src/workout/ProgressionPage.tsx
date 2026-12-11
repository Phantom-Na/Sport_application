import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import type { Workout } from '../db/types'
import { exerciseProgressList, formatDelta, formatValue, spokenDelta, spokenValue, type ExerciseProgress } from './loadProgress'
import { customNames, useProgramData } from './useProgramData'

const progressionHref = (p: Pick<ExerciseProgress, 'exerciseId' | 'mode'>) =>
  `#${ROUTES.progressionExercise}?id=${encodeURIComponent(p.exerciseId)}&mode=${p.mode}`

/** Sous-onglet Progression : la charge de départ et la charge actuelle de chaque exercice déjà fait. */
export function ProgressionPage() {
  const data = useProgramData()
  return (
    <main className="page" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.programme} />
      <PageHeader title="Progression" from={ROUTES.progression} />
      {data && <ProgressionList workouts={data.workouts} names={customNames(data)} />}
    </main>
  )
}

function ProgressionList({ workouts, names }: { workouts: Workout[]; names: ReadonlyMap<string, string> }) {
  const list = exerciseProgressList(workouts, names)
  if (list.length === 0)
    return (
      <section className="card">
        <p>Aucune séance terminée pour l'instant.</p>
        <p className="muted small">
          Termine une séance de <a href={`#${ROUTES.myProgramme}`}>Mon programme</a> pour suivre tes charges.
        </p>
      </section>
    )
  return (
    <ul className="card progress-list" aria-label="Exercices suivis">
      {list.map((p) => (
        <li key={`${p.exerciseId}|${p.mode}`}>
          <a href={progressionHref(p)}>
            <span className="progress-text">
              <strong>{p.name}</strong>
              {p.points.length === 1 ? (
                <span className="muted small">{`${formatValue(p.mode, p.current)} · première séance`}</span>
              ) : (
                <>
                  <span className="muted small" aria-hidden="true">{`${formatValue(p.mode, p.start)} → ${formatValue(p.mode, p.current)}`}</span>
                  {/* Ce que lit VoiceOver, unités en toutes lettres ; espaces autour pour ne pas coller les mots voisins. */}
                  <span className="sr-only">{` de ${spokenValue(p.mode, p.start)} à ${spokenValue(p.mode, p.current)}, ${spokenDelta(p.mode, p.delta)} `}</span>
                </>
              )}
            </span>
            {p.points.length > 1 && <Delta progress={p} />}
            <span className="progress-chevron" aria-hidden="true">›</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

function Delta({ progress: p }: { progress: ExerciseProgress }) {
  const trend = p.delta > 0 ? 'up' : p.delta < 0 ? 'down' : 'flat'
  return (
    <span className={`progress-delta ${trend}`} aria-hidden="true">
      {formatDelta(p.mode, p.delta)}
      {trend !== 'flat' && (trend === 'up' ? ' ▲' : ' ▼')}
    </span>
  )
}
