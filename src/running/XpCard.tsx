import { NBSP } from '../lib/text'

/** L'expérience d'une sortie : le total, pourquoi les 100 XP manquent (`note`), puis chaque gain. */
export function XpCard({ title, xp, note, lines }: { title: string; xp: number; note?: string; lines: [text: string, xp: number][] }) {
  return (
    <section className="card xp-card" aria-label="Expérience gagnée">
      <div className="xp-head">
        <span>{title}</span>
        <strong className="xp-total">{`+${xp}${NBSP}XP`}</strong>
      </div>
      {note && (
        <div className="xp-line">
          <span className="muted">{note}</span>
        </div>
      )}
      {lines.map(([text, gain]) => (
        <div className="xp-line" key={text}>
          <span>{text}</span>
          <b>{`+${gain}`}</b>
        </div>
      ))}
    </section>
  )
}
