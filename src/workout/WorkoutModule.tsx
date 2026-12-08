import { lazy, Suspense, useEffect } from 'react'
import { ROUTES } from '../app/router'
import { EditProgramPage } from './EditProgramPage'
import { EditSessionPage } from './EditSessionPage'
import { JourneyPage } from './JourneyPage'
import { MyProgrammePage } from './MyProgrammePage'
import { ProgrammeHome } from './ProgrammeHome'
import { WorkoutPage } from './WorkoutPage'
import { WorkoutSummary } from './WorkoutSummary'

// Choisir un exercice demande la bibliothèque (environ 810 Ko) : chargée seulement à ce moment-là.
const ExercisePicker = lazy(() => import('./ExercisePicker'))

/**
 * Accueil de Programme, Mon programme et les séances. Chargé à part, sans les 708 exercices :
 * l'usage quotidien ne télécharge pas la bibliothèque.
 */
export function WorkoutModule({ path, params }: { path: string; params: URLSearchParams }) {
  const query = params.toString()
  const sessionId = params.get('seance')
  useEffect(() => {
    // Chaque page s'ouvre en haut : le navigateur garderait sinon la position de la page précédente.
    window.scrollTo(0, 0)
  }, [path, query])
  if (path === ROUTES.myProgramme) return <MyProgrammePage />
  if (path === ROUTES.journey) return <JourneyPage />
  if (path === ROUTES.workout) {
    const finished = params.get('fin')
    return finished ? <WorkoutSummary id={finished} /> : <WorkoutPage />
  }
  if (path === ROUTES.myProgrammeEdit) return sessionId ? <EditSessionPage id={sessionId} /> : <EditProgramPage />
  if (path === ROUTES.pickExercise)
    return (
      <Suspense fallback={<main className="page" aria-busy="true" />}>
        <ExercisePicker sessionId={sessionId ?? ''} />
      </Suspense>
    )
  return <ProgrammeHome />
}
