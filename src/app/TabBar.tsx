import type { ReactNode } from 'react'
import { ROUTES } from './router'

const icon = (children: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

const TABS = [
  {
    label: 'Journal',
    path: ROUTES.today,
    // Carnet relié avec son marque-page.
    icon: icon(
      <>
        <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z" />
        <path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3" />
        <path d="M9 7h6M9 10.5h4" />
        <path d="M15.5 3v5l1.5-1 1.5 1V3" fill="currentColor" />
      </>,
    ),
  },
  {
    label: 'Sport',
    path: ROUTES.sport,
    icon: icon(<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />),
  },
  {
    label: 'Nutrition',
    path: ROUTES.nutrition,
    // Fourchette et couteau.
    icon: icon(
      <>
        <path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10" />
        <path d="M17 21V3c-2 1.5-3 4-3 7v3h3" />
      </>,
    ),
  },
]

export function TabBar({ path }: { path: string }) {
  // Le défi s'ouvre du Journal et y ramène, même si son adresse est dans Sport.
  const inDuel = path === ROUTES.duel || path.startsWith(ROUTES.duel + '/')
  const here = inDuel ? ROUTES.today : path
  return (
    <nav className="tabbar" aria-label="Navigation principale">
      <div className="tabbar-pill">
        {TABS.map((t) => {
          const active = here === t.path || here.startsWith(t.path + '/')
          return (
            <a key={t.path} href={`#${t.path}`} className={active ? 'tab active' : 'tab'} aria-current={active ? 'page' : undefined}>
              {t.icon}
              {t.label}
            </a>
          )
        })}
      </div>
    </nav>
  )
}
