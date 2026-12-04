import { BackLink, lastMainScreen, safeReturn } from '../app/nav'
import { ROUTES } from '../app/router'

const LINKS: { label: string; path: string }[] = [
  { label: 'Profil et cibles', path: ROUTES.profile },
  { label: 'Mes aliments', path: ROUTES.myFoods },
  { label: 'Sauvegarde', path: ROUTES.backup },
  { label: 'À propos', path: ROUTES.about },
]

export function SettingsPage({ backupOverdue = false, retour = null }: { backupOverdue?: boolean; retour?: string | null }) {
  return (
    <main className="page">
      <BackLink to={safeReturn(retour, lastMainScreen())} />
      <h1>Réglages</h1>
      <ul className="list settings-list">
        {LINKS.map((l) => (
          <li key={l.path}>
            <a href={`#${l.path}`}>{l.label}</a>
            {l.path === ROUTES.backup && backupOverdue && <span className="muted">À faire</span>}
          </li>
        ))}
      </ul>
    </main>
  )
}
