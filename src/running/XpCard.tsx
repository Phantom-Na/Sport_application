import type { Run } from '../db/types'
import { NBSP } from '../lib/text'
import { RECORD_XP, SESSION_XP, WEEK_XP } from '../workout/progress'
import type { KmGain } from './runs'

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

interface KmXpCardProps {
  title: string
  outing: Pick<Run, 'weeklyGoalKm'>
  gain: KmGain
  /** « course » : « Course terminée », « Une course est déjà comptée ce jour-là ». */
  one: string
  /** Trop courte pour les 100 XP : la distance à partir de laquelle ils viennent. */
  tooShort: string | false
}

/** L'expérience d'une course ou d'une séance de natation : les 100 XP, les records et la semaine. */
export function KmXpCard({ title, outing, gain: { counted, records, weekBonus, xp }, one, tooShort }: KmXpCardProps) {
  const missing = tooShort
    ? `Les 100${NBSP}XP viennent à partir de ${tooShort}${NBSP}: celle-ci compte pour tes kilomètres.`
    : `Une ${one} est déjà comptée ce jour-là${NBSP}: celle-ci compte pour tes kilomètres et tes records, mais pas pour les 100${NBSP}XP.`
  const lines: [string, number][] = []
  if (counted) lines.push([`${one[0].toUpperCase()}${one.slice(1)} terminée`, SESSION_XP])
  if (records.length > 0) lines.push([records.length > 1 ? `${records.length} records battus` : '1 record battu', RECORD_XP * records.length])
  if (weekBonus) lines.push([`Objectif de la semaine${NBSP}: ${outing.weeklyGoalKm}${NBSP}km`, WEEK_XP])
  return <XpCard title={title} xp={xp} note={counted ? undefined : missing} lines={lines} />
}
