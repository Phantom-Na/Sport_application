import { useEffect } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { ProgrammeHome } from './ProgrammeHome'

function MyProgrammeWaiting() {
  return (
    <main className="page">
      <BackLink to={ROUTES.programme} />
      <PageHeader title="Mon programme" from={ROUTES.myProgramme} />
      <div className="card">
        <p>Ton programme arrive bientôt : tes séances, avec l'expérience et les échelons.</p>
      </div>
    </main>
  )
}

/**
 * Accueil de Programme, Mon programme et les séances. Chargé à part, sans les 708 exercices :
 * l'usage quotidien ne télécharge pas la bibliothèque.
 */
export function WorkoutModule({ path }: { path: string; params: URLSearchParams }) {
  useEffect(() => {
    // Chaque page s'ouvre en haut : le navigateur garderait sinon la position de la page précédente.
    window.scrollTo(0, 0)
  }, [path])
  if (path === ROUTES.myProgramme) return <MyProgrammeWaiting />
  return <ProgrammeHome />
}
