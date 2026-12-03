import type { ReactNode } from 'react'
import { ROUTES, dateParam, useHashRoute } from './router'
import { TabBar } from './TabBar'
import { InstallHint } from './InstallHint'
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

function Page({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="page">
      <h1>{title}</h1>
      {children}
    </main>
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
  else if (path === ROUTES.myFoods) page = <MyFoodsPage />
  else if (path === ROUTES.savedMeals) page = <SavedMealsPage />
  else if (path === ROUTES.settings) page = <SettingsPage backupOverdue={backupOverdue} />
  else if (path.startsWith(ROUTES.weight)) page = <WeightPage />
  else if (path.startsWith(ROUTES.settings)) page = <Page title="Réglages" />
  else if (path === ROUTES.week) page = <WeekPage endDate={dateParam(params)} />
  else {
    page = <TodayScreen />
    onToday = true
  }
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
      <TabBar path={path} badges={{ [ROUTES.settings]: backupOverdue }} />
    </div>
  )
}
