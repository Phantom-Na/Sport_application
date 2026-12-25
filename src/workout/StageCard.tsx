import type { ReactNode } from 'react'

/** L'étape en cours (sommet, traversée) : son nom, ce qui manque (`left`) et son dessin. */
export function StageCard({ label, top, name, left, children }: { label: string; top: string; name: string; left: string; children: ReactNode }) {
  return (
    <section className="card" aria-label={label}>
      <p className="climb-top">
        <span>
          <span className="muted small">{top}</span>
          <strong>{name}</strong>
        </span>
        <span className="climb-left">{left}</span>
      </p>
      {children}
    </section>
  )
}
