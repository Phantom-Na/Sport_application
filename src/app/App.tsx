import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { noteMainScreen } from './nav'
import { ROUTES, dateParam, useHashRoute } from './router'
import { TabBar } from './TabBar'
import { InstallHint } from './InstallHint'
import { LoadErrorBoundary } from './LoadErrorBoundary'
import { UpdatePrompt } from './UpdatePrompt'
import { BackupPage } from '../backup/BackupPage'
import { useBackupOverdue } from '../backup/useBackupOverdue'
import { SettingsPage } from '../settings/SettingsPage'
import { AboutPage } from '../settings/AboutPage'
import { WeightPage } from '../weight/WeightPage'
import { MeasurementsPage } from '../body/MeasurementsPage'
import { PhotosPage } from '../body/PhotosPage'
import { PhotoPage } from '../body/PhotoPage'
import { ProfilePage } from '../profile/ProfilePage'
import { TodayScreen } from './TodayScreen'
import { NutritionPage } from '../nutrition/NutritionPage'
import { DayDetailPage } from '../journal/DayDetailPage'
import { WeekPage } from '../week/WeekPage'

// Les 708 exercices pèsent lourd : la bibliothèque se charge à part, à la première visite (fichier mis en cache hors ligne).
const ProgrammePage = lazy(() => import('../programme/ProgrammePage').then((m) => ({ default: m.ProgrammePage })))
// Accueil de Sport, musculation, course à pied, vélo, natation et football : un fichier léger, sans la bibliothèque.
const WorkoutModule = lazy(() => import('../workout/WorkoutModule').then((m) => ({ default: m.WorkoutModule })))

/** L'accueil de Sport et toutes ses pages (bibliothèque, Mon programme, séance, course, vélo, natation, football). */
const onSport = (path: string) => path === ROUTES.sport || path.startsWith(ROUTES.sport + '/')
/** Les deux sous-onglets de Nutrition. */
const onNutrition = (path: string) => path === ROUTES.nutrition || path.startsWith(ROUTES.nutrition + '/')
/** La bibliothèque, y compris les anciens liens `#/programme?groupe=…`. */
const onLibrary = (path: string, params: URLSearchParams) => path === ROUTES.exercises || (path === ROUTES.sport && params.has('groupe'))

function Lazy({ children }: { children: ReactNode }) {
  return (
    // Chaque module a son propre filet (clé distincte) : une panne de la bibliothèque ne bloque pas Mon programme.
    <LoadErrorBoundary>
      <Suspense fallback={<main className="page" aria-busy="true" />}>{children}</Suspense>
    </LoadErrorBoundary>
  )
}

export function App() {
  const { path, params } = useHashRoute()
  const backupOverdue = useBackupOverdue()
  let page: ReactNode
  let onToday = false
  if (path === ROUTES.backup) page = <BackupPage />
  else if (path === ROUTES.about) page = <AboutPage />
  else if (path === ROUTES.profile) page = <ProfilePage />
  else if (path === ROUTES.settings) page = <SettingsPage backupOverdue={backupOverdue} retour={params.get('retour')} />
  else if (path === ROUTES.weight) page = <WeightPage />
  else if (path === ROUTES.measurements) page = <MeasurementsPage />
  else if (path === ROUTES.photos) page = <PhotosPage />
  else if (path === ROUTES.photo) page = <PhotoPage id={params.get('id')} />
  else if (path === ROUTES.nutrition) page = <NutritionPage key="repas" tab="repas" />
  else if (path === ROUTES.supplements) page = <NutritionPage key="complements" tab="complements" />
  else if (onLibrary(path, params))
    page = (
      <Lazy key="library">
        <ProgrammePage params={params} />
      </Lazy>
    )
  else if (onSport(path))
    page = (
      <Lazy key="workout">
        <WorkoutModule path={path} params={params} />
      </Lazy>
    )
  else if (path === ROUTES.week) page = <WeekPage endDate={dateParam(params)} />
  else if (path === ROUTES.dayDetail) page = <DayDetailPage date={dateParam(params)} />
  else {
    page = <TodayScreen />
    onToday = true
  }
  const query = params.toString()
  const here = path + (query ? `?${query}` : '')
  const onMainScreen = onToday || onNutrition(path) || onSport(path)
  useEffect(() => {
    if (onMainScreen) noteMainScreen(here)
  }, [onMainScreen, here])
  return (
    <div className="app">
      <div className="top-banners">
        <UpdatePrompt />
        <InstallHint />
        {onToday && backupOverdue && (
          <p className="banner" role="note">
            Pense à sauvegarder tes données. <a href={`#${ROUTES.backup}`}>Sauvegarder</a>
          </p>
        )}
      </div>
      {page}
      <TabBar path={path} />
    </div>
  )
}
