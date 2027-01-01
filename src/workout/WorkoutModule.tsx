import { lazy, Suspense, useEffect } from 'react'
import { LoadErrorBoundary } from '../app/LoadErrorBoundary'
import { ROUTES } from '../app/router'
import { CalendarPage } from '../calendar/CalendarPage'
import { PlanFormPage } from '../calendar/PlanFormPage'
import { RideDonePage } from '../cycling/RideDonePage'
import { RideFormPage } from '../cycling/RideFormPage'
import { RidingPage } from '../cycling/RidingPage'
import { SummitsPage } from '../cycling/SummitsPage'
import { DuelPage } from '../duel/DuelPage'
import { DuelPausePage } from '../duel/DuelPausePage'
import { DuelRulesPage } from '../duel/DuelRulesPage'
import { FootballDonePage } from '../football/FootballDonePage'
import { FootballFormPage } from '../football/FootballFormPage'
import { FootballPage } from '../football/FootballPage'
import { RunDonePage } from '../running/RunDonePage'
import { RunFormPage } from '../running/RunFormPage'
import { RunningPage } from '../running/RunningPage'
import { SwimDonePage } from '../swimming/SwimDonePage'
import { SwimFormPage } from '../swimming/SwimFormPage'
import { SwimmingPage } from '../swimming/SwimmingPage'
import { CustomExercisePage } from './CustomExercisePage'
import { EditProgramPage } from './EditProgramPage'
import { EditSessionPage } from './EditSessionPage'
import { ExerciseProgressPage } from './ExerciseProgressPage'
import { JourneyPage } from './JourneyPage'
import { blockFromParam } from './moves'
import { MyProgrammePage } from './MyProgrammePage'
import { ProgressionPage } from './ProgressionPage'
import { sportOf } from './ranks'
import { SportHome } from './SportHome'
import { StrengthPage } from './StrengthPage'
import { WorkoutPage } from './WorkoutPage'
import { WorkoutSummary } from './WorkoutSummary'

// Choisir un exercice demande la bibliothèque (environ 810 Ko) : chargée seulement à ce moment-là.
const ExercisePicker = lazy(() => import('./ExercisePicker'))

/**
 * Accueil de Sport, musculation, course à pied, vélo, natation, football, calendrier et défi. Chargé à part, sans les 708 exercices :
 * l'usage quotidien ne télécharge pas la bibliothèque.
 */
export function WorkoutModule({ path, params }: { path: string; params: URLSearchParams }) {
  const query = params.toString()
  const sessionId = params.get('seance')
  // Dans le défi, seul le jour (`?d=`) ouvre une autre page : changer de mois (`?m=`) ne bouge rien.
  // Dans le calendrier, changer de jour ou de vue non plus.
  const screen = path === ROUTES.duel ? params.get('d') : path === ROUTES.calendar ? '' : query
  useEffect(() => {
    // Chaque page s'ouvre en haut : le navigateur garderait sinon la position de la page précédente.
    window.scrollTo(0, 0)
  }, [path, screen])
  if (path === ROUTES.myProgramme) return <MyProgrammePage />
  if (path === ROUTES.customExercise) return <CustomExercisePage params={params} />
  if (path === ROUTES.strength) return <StrengthPage />
  if (path === ROUTES.running) return <RunningPage />
  if (path === ROUTES.runForm) return <RunFormPage key={query} params={params} />
  if (path === ROUTES.runDone) return <RunDonePage key={query} params={params} />
  if (path === ROUTES.riding) return <RidingPage />
  if (path === ROUTES.rideForm) return <RideFormPage key={query} params={params} />
  if (path === ROUTES.rideDone) return <RideDonePage key={query} params={params} />
  if (path === ROUTES.summits) return <SummitsPage />
  if (path === ROUTES.swimming) return <SwimmingPage />
  if (path === ROUTES.swimForm) return <SwimFormPage key={query} params={params} />
  if (path === ROUTES.swimDone) return <SwimDonePage key={query} params={params} />
  if (path === ROUTES.football) return <FootballPage />
  if (path === ROUTES.footballForm) return <FootballFormPage key={query} params={params} />
  if (path === ROUTES.footballDone) return <FootballDonePage key={query} params={params} />
  if (path === ROUTES.calendar) return <CalendarPage params={params} />
  if (path === ROUTES.planForm) return <PlanFormPage key={query} params={params} />
  if (path === ROUTES.duel) return <DuelPage params={params} />
  if (path === ROUTES.duelRules) return <DuelRulesPage />
  if (path === ROUTES.duelPause) return <DuelPausePage />
  if (path === ROUTES.rank) return <JourneyPage sport={sportOf(params.get('sport'))} />
  if (path === ROUTES.progression) return <ProgressionPage />
  if (path === ROUTES.progressionExercise) return <ExerciseProgressPage id={params.get('id') ?? ''} mode={params.get('mode')} />
  if (path === ROUTES.workout) {
    const finished = params.get('fin')
    return finished ? <WorkoutSummary id={finished} retour={params.get('retour')} /> : <WorkoutPage />
  }
  if (path === ROUTES.myProgrammeEdit) return sessionId ? <EditSessionPage id={sessionId} /> : <EditProgramPage />
  if (path === ROUTES.pickExercise)
    return (
      // Si la bibliothèque ne se charge pas, on peut quand même revenir à la séance-modèle.
      <LoadErrorBoundary key={sessionId} back={`${ROUTES.myProgrammeEdit}?seance=${sessionId ?? ''}`}>
        <Suspense fallback={<main className="page" aria-busy="true" />}>
          <ExercisePicker sessionId={sessionId ?? ''} bloc={blockFromParam(params.get('bloc'))} />
        </Suspense>
      </LoadErrorBoundary>
    )
  return <SportHome />
}
