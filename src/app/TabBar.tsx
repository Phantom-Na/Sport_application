import type { ReactNode } from 'react'
import { ROUTES } from './router'

const icon = (children: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

const TABS = [
  {
    label: "Aujourd'hui",
    path: ROUTES.today,
    icon: icon(
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 3a9 9 0 0 1 9 9h-9z" fill="currentColor" />
      </>,
    ),
  },
  { label: 'Poids', path: ROUTES.weight, icon: icon(<path d="M3 20h18M6 16l4-5 3 3 5-7" />) },
  {
    label: 'Réglages',
    path: ROUTES.settings,
    icon: icon(
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
      </>,
    ),
  },
]

export function TabBar({ path, badges = {} }: { path: string; badges?: Record<string, boolean> }) {
  return (
    <nav className="tabbar" aria-label="Navigation principale">
      {TABS.map((t) => {
        const active = path === t.path || path.startsWith(t.path + '/')
        return (
          <a key={t.path} href={`#${t.path}`} className={active ? 'tab active' : 'tab'} aria-current={active ? 'page' : undefined}>
            {t.icon}
            {t.label}
            {badges[t.path] && <span className="badge" aria-hidden="true" />}
          </a>
        )
      })}
    </nav>
  )
}
