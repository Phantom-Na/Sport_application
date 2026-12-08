import { useEffect } from 'react'
import { ROUTES } from '../app/router'
import { JourneyPage } from './JourneyPage'
import { MyProgrammePage } from './MyProgrammePage'
import { ProgrammeHome } from './ProgrammeHome'

/**
 * Accueil de Programme, Mon programme et les séances. Chargé à part, sans les 708 exercices :
 * l'usage quotidien ne télécharge pas la bibliothèque.
 */
export function WorkoutModule({ path }: { path: string; params: URLSearchParams }) {
  useEffect(() => {
    // Chaque page s'ouvre en haut : le navigateur garderait sinon la position de la page précédente.
    window.scrollTo(0, 0)
  }, [path])
  if (path === ROUTES.myProgramme) return <MyProgrammePage />
  if (path === ROUTES.journey) return <JourneyPage />
  return <ProgrammeHome />
}
