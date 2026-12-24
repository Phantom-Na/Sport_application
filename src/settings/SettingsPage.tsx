import { BackLink, lastMainScreen, safeReturn } from '../app/nav'
import { ROUTES } from '../app/router'

const LINKS: { label: string; path: string }[] = [
  { label: 'Profil et cibles', path: ROUTES.profile },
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
            {/* « À faire » dans le lien, avant le chevron, comme les détails de Profil et cibles. */}
            <a href={`#${l.path}`}>
              {l.label}
              {l.path === ROUTES.backup && backupOverdue && ' '}
              {l.path === ROUTES.backup && backupOverdue && <span className="muted link-detail">À faire</span>}
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
