import { ROUTES } from './router'

const TABS = [
  { label: "Aujourd'hui", path: ROUTES.today },
  { label: 'Poids', path: ROUTES.weight },
  { label: 'Réglages', path: ROUTES.settings },
]

export function TabBar({ path, badges = {} }: { path: string; badges?: Record<string, boolean> }) {
  return (
    <nav className="tabbar" aria-label="Navigation principale">
      {TABS.map((t) => {
        const active = path === t.path || path.startsWith(t.path + '/')
        return (
          <a key={t.path} href={`#${t.path}`} className={active ? 'tab active' : 'tab'} aria-current={active ? 'page' : undefined}>
            {t.label}
            {badges[t.path] && <span className="badge" aria-hidden="true" />}
          </a>
        )
      })}
    </nav>
  )
}
