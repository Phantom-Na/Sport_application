import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { EXERCISE_COUNT, MUSCLE_GROUP_COUNT } from '../programme/libraryStats'
import { Planet } from './Planet'
import type { Workout } from '../db/types'
import { fmt, plural } from './format'
import { bestGain, exerciseProgressList, formatDelta } from './loadProgress'
import { PLANETS, computeProgress, weekSessions } from './progress'
import { customNames, useProgramData } from './useProgramData'
import { NBSP } from '../lib/text'
import { useNow } from '../lib/useNow'

const weekLine = (done: number, goal: number) => `${done} / ${goal} séance${goal > 1 ? 's' : ''} cette semaine`

/** Carte Progression : la meilleure progression, sinon le nombre d'exercices suivis, sinon une invitation. */
function progressionLine(workouts: Workout[], names: ReadonlyMap<string, string>): string {
  const list = exerciseProgressList(workouts, names)
  const best = bestGain(list)
  if (best) return `Meilleure progression${NBSP}: ${best.name} ${formatDelta(best.mode, best.delta)}`
  if (list.length > 0) return plural(list.length, 'exercice suivi', 'exercices suivis')
  return 'Termine une séance pour suivre tes charges'
}

/** Musculation : l'échelon, le programme, la progression des charges et la bibliothèque. */
export function StrengthPage() {
  const data = useProgramData()
  const now = useNow()
  const progress = data ? computeProgress(data.workouts) : undefined
  const rank = progress?.rank ?? 0
  const planet = PLANETS[rank]
  return (
    <main className="page">
      <BackLink to={ROUTES.sport} />
      <PageHeader title="Musculation" from={ROUTES.strength} />
      <div className="hub">
        <a className="hub-card" href={`#${ROUTES.rank}`}>
          <Planet name={planet} size={52} />
          <span className="hub-text">
            <strong>Échelon</strong>
            {progress && <span>{`${planet} · ${rank + 1} sur ${PLANETS.length} · ${fmt(progress.totalXp)}${NBSP}XP`}</span>}
          </span>
          <span className="hub-chevron" aria-hidden="true">›</span>
        </a>
        <a className="hub-card" href={`#${ROUTES.myProgramme}`}>
          <span className="hub-text">
            <strong>Mon programme</strong>
            {data && <span>{data.sessions.length === 0 ? 'Crée ton programme' : weekLine(weekSessions(data.workouts, now), data.goal)}</span>}
          </span>
          <span className="hub-chevron" aria-hidden="true">›</span>
        </a>
        <a className="hub-card" href={`#${ROUTES.progression}`}>
          <span className="hub-text">
            <strong>Progression</strong>
            {data && <span>{progressionLine(data.workouts, customNames(data))}</span>}
          </span>
          <span className="hub-chevron" aria-hidden="true">›</span>
        </a>
        <a className="hub-card" href={`#${ROUTES.exercises}`}>
          <span className="hub-text">
            <strong>Exercices</strong>
            <span>
              {EXERCISE_COUNT} exercices · {MUSCLE_GROUP_COUNT} groupes musculaires
            </span>
          </span>
          <span className="hub-chevron" aria-hidden="true">›</span>
        </a>
      </div>
    </main>
  )
}
