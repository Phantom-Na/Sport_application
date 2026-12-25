import type { ReactNode } from 'react'
import { keepTogether } from '../lib/text'
import { XpBar } from './RankCard'

export interface JourneyStep {
  name: string
  icon: ReactNode
  /** Sous le nom : ce qu'il faut, où l'on en est, ou le jour où c'est fait. */
  text: string
}

/** Les étapes d'un sport : celles faites, celle en cours (`current`, avec sa part `share`) et celles à venir. */
export function JourneyList({ steps, current, share, reached }: { steps: JourneyStep[]; current: number; share: number; reached: string }) {
  return (
    <ol className="card journey">
      {steps.map(({ name, icon, text }, i) => {
        const state = i < current ? 'past' : i === current ? 'current' : 'future'
        return (
          <li key={name} className={state} aria-label={`${i + 1} ${name}`}>
            <span className="journey-planet">{icon}</span>
            <span className="journey-text">
              <span><span className="muted small">{i + 1}</span> <strong>{keepTogether(name)}</strong></span>
              {state === 'current' && <XpBar share={share} />}
              <span className={state === 'current' ? 'accent small' : 'muted small'}>{text}</span>
            </span>
            {state === 'past' && <span className="check" aria-label={reached}>✓</span>}
            {state === 'current' && <span className="pill">Toi</span>}
          </li>
        )
      })}
    </ol>
  )
}

/** Les trois chiffres au-dessus de la liste ; le premier ressort. */
export function Totals({ items }: { items: [value: string | number, label: string][] }) {
  return (
    <div className="card totals" role="group" aria-label="Totaux">
      {items.map(([value, label], i) => (
        <span key={label}><strong className={i === 0 ? 'accent' : undefined}>{value}</strong><span className="muted small">{label}</span></span>
      ))}
    </div>
  )
}
