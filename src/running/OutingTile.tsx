import type { ReactNode } from 'react'

/** Une sortie dans la journée : elle rouvre son bilan. `gain` : ce qu'elle a rapporté, à droite. */
export function OutingTile({ theme, icon, title, facts, gain, href }: { theme: string; icon: ReactNode; title: string; facts: string; gain?: string; href: string }) {
  return (
    <a className={`tile done-workout ${theme}`} href={href}>
      <span className="run-head">
        {icon}
        <span className="done-text">
          <strong>{title}</strong>
          <span className="muted small">{facts}</span>
        </span>
      </span>
      {gain && <span className="done-xp">{gain}</span>}
    </a>
  )
}
