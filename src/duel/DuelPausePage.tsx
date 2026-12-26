import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink } from '../app/nav'
import { ROUTES, replaceWith } from '../app/router'
import { daysBetween, toLocalDateKey } from '../lib/dates'
import { NBSP, spoken } from '../lib/text'
import { useNow } from '../lib/useNow'
import { plural } from '../workout/format'
import { DUEL_START, countOf, duelDay, duelEnd, isHeld, openPause, pauseFloor, type DuelData } from './duel'
import { dayMonth, dayName, duelNow, pauseText, pushUps, rivalName } from './format'
import { deletePause, endPause, readDuel, startPause } from './duelRepo'

interface DateFormProps {
  label: string
  action: string
  /** Premier jour possible ; le dernier est aujourd'hui. */
  min: string
  today: string
  save: (date: string) => Promise<unknown>
  /** Ce qu'il faut savoir avant de choisir ce jour. */
  note?: (date: string) => string | undefined
}

/** Un jour à choisir, aujourd'hui d'office, puis retour à la page du défi. */
function DateForm({ label, action, min, today, save, note }: DateFormProps) {
  const [date, setDate] = useState(today)
  // Le sélecteur de l'iPhone laisse choisir hors de min et max : on vérifie nous-mêmes.
  const valid = date >= min && date <= today
  const warning = valid && note?.(date)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (!valid) return
        await save(date)
        replaceWith(ROUTES.duel)
      }}
    >
      <label htmlFor="duel-date">{label}</label>
      <input id="duel-date" type="date" min={min} max={today} value={date} onChange={(e) => setDate(e.target.value)} />
      {!valid && <p className="field-error" role="alert">{`Choisis un jour entre le ${dayMonth(min, today)} et aujourd’hui.`}</p>}
      {warning && <p className="small">{warning}</p>}
      <button type="submit" className="primary wide" disabled={!valid}>{action}</button>
    </form>
  )
}

function StartPause({ data: { rival, pauses, days }, today }: { data: DuelData; today: string }) {
  const note = (from: string) => {
    const number = duelDay(today, pauses)
    if (from === today && typeof number === 'number' && isHeld(days.find((d) => d.date === today), number))
      return 'Ta journée est tenue : pour la garder, mets plutôt en pause demain.'
    if (days.some((d) => d.date >= from && d.date <= today && (countOf(d) || d.videoSent || d.videoReceived)))
      return 'Ce qui est noté depuis ce jour ne comptera plus : ces pompes seront à refaire à la reprise.'
  }
  return (
    <section className="duel-hero" aria-label="Mettre en pause">
      <p>{`Préviens ${rivalName(rival)} le jour même. Le défi s’arrête pour vous deux et personne ne perd.`}</p>
      <p>À la reprise, vous repartez au même nombre et la date de fin recule d’autant. Notez les mêmes dates dans vos deux applis.</p>
      <DateForm label="Premier jour sans pompes" action="Mettre en pause" min={pauseFloor(pauses)} today={today} save={startPause} note={note} />
    </section>
  )
}

const EndPause = ({ from, number, today }: { from: string; number: number; today: string }) => (
  <section className="duel-hero" aria-label="Reprendre">
    <p className="duel-day">{`En pause depuis le ${dayName(from, today)}`}</p>
    <p>{`Vous repartez au jour ${number}${NBSP}: ${pushUps(number)}.`}</p>
    <DateForm label="Jour de la reprise" action="Reprendre le défi" min={from} today={today} save={endPause} />
  </section>
)

function PauseList({ data: { pauses }, today }: { data: DuelData; today: string }) {
  const remove = (from: string) => {
    if (window.confirm('Supprimer cette pause ? Le numéro des jours suivants change.')) void deletePause(from)
  }
  return (
    <>
      {pauses.length > 0 && (
        <>
          <h2 id="duel-pauses">Vos pauses</h2>
          <ul className="card list duel-pauses" aria-labelledby="duel-pauses">
            {pauses.map((p) => {
              const text = pauseText(p, today)
              return (
                <li key={p.from}>
                  <span>
                    {text}
                    {p.to && <> <small className="muted">{plural(daysBetween(p.from, p.to), 'jour')}</small></>}
                  </span>
                  <button type="button" className="danger" aria-label={spoken(`Supprimer la pause : ${text[0].toLowerCase()}${text.slice(1)}`)} onClick={() => remove(p.from)}>
                    Supprimer
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {!openPause(pauses) && <p className="muted small">{`Dernier jour du défi${NBSP}: ${dayName(duelEnd(pauses), today)}.`}</p>}
    </>
  )
}

function Pause({ data, today }: { data: DuelData; today: string }) {
  const now = duelNow(data, today)
  return (
    <>
      {now.kind === 'before' && <p>{`Le défi commence le ${dayName(DUEL_START, today)}. Tu pourras le mettre en pause ici.`}</p>}
      {now.kind === 'day' && <StartPause data={data} today={today} />}
      {now.kind === 'paused' && <EndPause from={now.from} number={now.number} today={today} />}
      <PauseList data={data} today={today} />
    </>
  )
}

/** Blessé ou malade : mettre le défi en pause, le reprendre, corriger les pauses. */
export function DuelPausePage() {
  const data = useLiveQuery(readDuel, [])
  const today = toLocalDateKey(useNow())
  return (
    <main className="page duel-theme" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.duel} />
      <h1>Blessé ou malade</h1>
      {data && <Pause data={data} today={today} />}
    </main>
  )
}
