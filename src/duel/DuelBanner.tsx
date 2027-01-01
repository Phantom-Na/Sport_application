import { ROUTES } from '../app/router'
import { PushUpIcon } from '../workout/sportIcons'
import { DUEL_DAYS, DUEL_START, duelEnd, type DuelData } from './duel'
import { dayMonth, duelNow, duelTile } from './format'

const EMPTY: DuelData = { pauses: [], days: [] }

/**
 * Le défi de l'année, tout en haut du Journal : la journée d'aujourd'hui et l'avancée du 1er janvier au dernier jour, puis le bilan.
 * C'est la seule porte du défi : elle reste après la fin, pour corriger le dernier jour et revoir l'année.
 * Avant que les données soient lues, la carte garde sa place sans se montrer : rien ne saute, rien de faux ne s'affiche.
 */
export function DuelBanner({ data, today }: { data: DuelData | undefined; today: string }) {
  const duel = data ?? EMPTY
  const now = duelNow(duel, today)
  // Rien à revoir pour qui n'a jamais compté une pompe.
  if (now.kind === 'before' || (now.kind === 'over' && data && !data.days.length)) return null
  const paused = now.kind === 'paused'
  const { done, rest, detail } = duelTile(duel, now, today)
  const state = paused ? 'En pause' : now.kind === 'over' ? 'Terminé' : `Jour ${now.number} sur ${DUEL_DAYS}`
  const share = now.kind === 'over' ? 1 : (paused ? now.number - 1 : now.number) / DUEL_DAYS
  return (
    <a className="duel-theme duel-year" href={`#${ROUTES.duel}`} style={data ? undefined : { visibility: 'hidden' }}>
      <span className="sport-top">
        <span className="sport-icon">
          <PushUpIcon />
        </span>
        <span className="hub-text">
          <strong>{`Défi de l’année ${DUEL_START.slice(0, 4)}`}</strong> <span>{state}</span>
        </span>
        <span className="hub-chevron" aria-hidden="true">›</span>
      </span>{' '}
      <span className="duel-year-day">
        <b>{done}</b>
        {rest}
      </span>{' '}
      <span className="duel-year-left">{detail}</span>{' '}
      <span className="bar" aria-hidden="true">
        <span className="bar-fill" style={{ width: `${share * 100}%` }} />
      </span>
      <span className="duel-year-ends">
        <span>{dayMonth(DUEL_START, DUEL_START)}</span> <span>{paused ? 'fin repoussée' : dayMonth(duelEnd(duel.pauses), DUEL_START)}</span>
      </span>
    </a>
  )
}
