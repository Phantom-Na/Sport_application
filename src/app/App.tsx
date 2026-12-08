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
import { ProfilePage } from '../profile/ProfilePage'
import { TodayScreen } from './TodayScreen'
import { MyFoodsPage } from '../foods/MyFoodsPage'
import { SavedMealsPage } from '../savedMeals/SavedMealsPage'
import { WeekPage } from '../week/WeekPage'

// Les 708 exercices pèsent lourd : l'onglet Programme se charge à part, à la première visite (fichier mis en cache hors ligne).
const ProgrammePage = lazy(() => import('../programme/ProgrammePage').then((m) => ({ default: m.ProgrammePage })))

/** L'accueil de Programme et toutes ses pages (bibliothèque, Mon programme). */
const onProgramme = (path: string) => path === ROUTES.programme || path.startsWith(ROUTES.programme + '/')

export function App() {
  const { path, params } = useHashRoute()
  const backupOverdue = useBackupOverdue()
  let page: ReactNode
  let onToday = false
  if (path === ROUTES.backup) page = <BackupPage />
  else if (path === ROUTES.about) page = <AboutPage />
  else if (path === ROUTES.profile) page = <ProfilePage />
  else if (path === ROUTES.myFoods) page = <MyFoodsPage />
  else if (path === ROUTES.settings) page = <SettingsPage backupOverdue={backupOverdue} retour={params.get('retour')} />
  else if (path === ROUTES.weight) page = <WeightPage />
  else if (path === ROUTES.meals) page = <SavedMealsPage />
  else if (onProgramme(path))
    page = (
      <LoadErrorBoundary>
        <Suspense fallback={<main className="page" aria-busy="true" />}>
          <ProgrammePage path={path} params={params} />
        </Suspense>
      </LoadErrorBoundary>
    )
  else if (path === ROUTES.week) page = <WeekPage endDate={dateParam(params)} />
  else {
    page = <TodayScreen />
    onToday = true
  }
  const query = params.toString()
  const here = path + (query ? `?${query}` : '')
  const onMainScreen = onToday || path === ROUTES.meals || onProgramme(path)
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
