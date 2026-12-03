import type { ReactNode } from 'react'
import { ROUTES, useHashRoute } from './router'
import { TabBar } from './TabBar'
import { InstallHint } from './InstallHint'
import { UpdatePrompt } from './UpdatePrompt'

function Page({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="page">
      <h1>{title}</h1>
      {children}
    </main>
  )
}

export function App() {
  const { path } = useHashRoute()
  let page: ReactNode
  if (path.startsWith(ROUTES.weight)) page = <Page title="Poids" />
  else if (path.startsWith(ROUTES.settings)) page = <Page title="Réglages" />
  else page = <Page title="Aujourd'hui" />
  return (
    <div className="app">
      <div className="top-banners">
        <UpdatePrompt />
        <InstallHint />
      </div>
      {page}
      <TabBar path={path} />
    </div>
  )
}
