import { useState } from 'react'
import { runDay } from './format'
import { runsInOrder, type Outing } from './runs'

/** Sorties montrées d'emblée ; les plus anciennes attendent « Voir toutes… ». */
const FIRST = 10

/** « Tes courses », « Aucune course pour l’instant. », « Voir toutes les courses ». */
export const listWords = (one: string) => ({ title: `Tes ${one}s`, none: `Aucune ${one} pour l’instant.`, all: `Voir toutes les ${one}s` })

interface OutingListProps<T extends Outing> {
  outings: T[]
  today: string
  words: ReturnType<typeof listWords>
  /** En gros : « 8 km », « 1 800 m ». */
  title: (outing: T) => string
  /** Sous le jour : le ressenti, le lieu. */
  note?: (outing: T) => string | undefined
  /** Durée, allure ou vitesse… sous le titre. */
  facts: (outing: T) => string
  href: (id: string) => string
}

/** Titre et liste des sorties, la plus récente d'abord. */
export function OutingList<T extends Outing>({ outings, today, words, title, note = (o) => o.feeling, facts, href }: OutingListProps<T>) {
  const [all, setAll] = useState(false)
  const rows = runsInOrder(outings).reverse()
  return (
    <>
      <h2 id="outings-title">{words.title}</h2>
      {rows.length === 0 && <p className="muted">{words.none}</p>}
      {rows.length > 0 && (
        <ul className="run-list" aria-labelledby="outings-title">
          {(all ? rows : rows.slice(0, FIRST)).map((r) => (
            <li key={r.id}>
              <a className="tile" href={href(r.id)}>
                <span>
                  <strong>{runDay(r.date, today)}</strong>
                  {note(r) && <span className="muted small">{note(r)}</span>}
                </span>
                <span>
                  <b>{title(r)}</b>
                  <span className="muted small">{facts(r)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {!all && rows.length > FIRST && (
        <button type="button" className="wide" onClick={() => setAll(true)}>{`${words.all} (${rows.length})`}</button>
      )}
    </>
  )
}
