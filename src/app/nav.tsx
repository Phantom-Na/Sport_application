import { useBackupOverdue } from '../backup/useBackupOverdue'
import { ROUTES } from './router'

const RETURNABLE = [ROUTES.today, ROUTES.sport, ROUTES.nutrition]

function isReturnable(route: string): boolean {
  const path = route.split('?')[0]
  return RETURNABLE.some((r) => path === r || path.startsWith(r + '/'))
}

/** L'écran où revenir depuis Réglages : seulement un des trois onglets, sinon `fallback` (le Journal par défaut). */
export function safeReturn(retour: string | null, fallback: string = ROUTES.today): string {
  return retour && isReturnable(retour) ? retour : fallback
}

// Dernier écran principal affiché : Réglages y revient même après être passé par une de ses pages.
let lastMain: string = ROUTES.today
// Dernier Journal affiché, avec son jour : le défi s'ouvre de là et y ramène.
let lastDay: string = ROUTES.today
// Dernière page du défi affichée, avec son mois : ses règles et sa pause y ramènent.
let lastDuel: string = ROUTES.duel

export function noteMainScreen(route: string): void {
  if (!isReturnable(route)) return
  lastMain = route
  const path = route.split('?')[0]
  if (path === ROUTES.today) lastDay = route
  if (path === ROUTES.duel) lastDuel = route
}

export function lastJournal(): string {
  return lastDay
}

export function lastDuelPage(): string {
  return lastDuel
}

export function lastMainScreen(): string {
  return lastMain
}

/** Roue dentée qui ouvre Réglages, avec une pastille si la sauvegarde est en retard. */
export function SettingsButton({ from }: { from: string }) {
  const overdue = useBackupOverdue()
  return (
    <a className="gear" href={`#${ROUTES.settings}?retour=${encodeURIComponent(from)}`} aria-label="Réglages">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </svg>
      {overdue && <span className="badge" aria-hidden="true" />}
    </a>
  )
}

/** Lien « ‹ Retour » vers une page parente. */
export function BackLink({ to }: { to: string }) {
  return (
    <a className="back" href={`#${to}`}>
      ‹ Retour
    </a>
  )
}

/** Titre d'un écran principal, avec la roue des réglages à droite. */
export function PageHeader({ title, from }: { title: string; from: string }) {
  return (
    <header className="page-head">
      <h1>{title}</h1>
      <SettingsButton from={from} />
    </header>
  )
}

/** Flèche d'un bouton « Jour précédent » ou « Jour suivant ». */
export function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'M15 18l-6-6 6-6' : 'M9 6l6 6-6 6'} />
    </svg>
  )
}
