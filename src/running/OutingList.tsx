import { useState } from 'react'
import type { Run } from '../db/types'
import { formatKm, runDay } from './format'
import { runsInOrder } from './runs'

/** Sorties montrées d'emblée ; les plus anciennes attendent « Voir toutes… ». */
const FIRST = 10

interface OutingListProps<T extends Run> {
  outings: T[]
  today: string
  /** « courses », « sorties ». */
  many: string
  /** Durée, allure ou vitesse… sous les kilomètres. */
  facts: (outing: T) => string
  href: (id: string) => string
}

/** Titre et liste des sorties, la plus récente d'abord. */
export function OutingList<T extends Run>({ outings, today, many, facts, href }: OutingListProps<T>) {
  const [all, setAll] = useState(false)
  const rows = runsInOrder(outings).reverse()
  return (
    <>
      <h2 id="outings-title">{`Tes ${many}`}</h2>
      {rows.length === 0 && <p className="muted">{`Aucune ${many.slice(0, -1)} pour l’instant.`}</p>}
      {rows.length > 0 && (
        <ul className="run-list" aria-labelledby="outings-title">
          {(all ? rows : rows.slice(0, FIRST)).map((r) => (
            <li key={r.id}>
              <a className="tile" href={href(r.id)}>
                <span>
                  <strong>{runDay(r.date, today)}</strong>
                  {r.feeling && <span className="muted small">{r.feeling}</span>}
                </span>
                <span>
                  <b>{formatKm(r.meters)}</b>
                  <span className="muted small">{facts(r)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {!all && rows.length > FIRST && (
        <button type="button" className="wide" onClick={() => setAll(true)}>{`Voir toutes les ${many} (${rows.length})`}</button>
      )}
    </>
  )
}
