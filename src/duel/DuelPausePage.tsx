import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink, lastDuelPage } from '../app/nav'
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
  /** Premier et dernier jours possibles ; le dernier est choisi d'office. */
  min: string
  max: string
  today: string
  save: (date: string) => Promise<unknown>
  /** Ce qu'il faut savoir avant de choisir ce jour. */
  note?: (date: string) => string | undefined
  /** À ajouter quand le jour choisi est refusé. */
  help?: string
}

/** Un jour à choisir, puis retour à la page du défi. Le bouton ne porte pas les mots du lien qui mène ici : un double toucher ne valide rien. */
function DateForm({ label, action, min, max, today, save, note, help = '' }: DateFormProps) {
  const [date, setDate] = useState(max)
  // Le sélecteur de l'iPhone laisse choisir hors de min et max : on vérifie nous-mêmes.
  const valid = date >= min && date <= max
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
      <input id="duel-date" type="date" min={min} max={max} value={date} onChange={(e) => setDate(e.target.value)} />
      {!valid && <p className="field-error" role="alert">{`Choisis un jour entre le ${dayMonth(min, today)} et ${max === today ? 'aujourd’hui' : `le ${dayMonth(max, today)}`}.${help}`}</p>}
      {warning && <p className="small">{warning}</p>}
      <button type="submit" className="primary wide" disabled={!valid}>{action}</button>
    </form>
  )
}

/** `last` : dernier jour où la pause peut commencer, aujourd'hui ou la fin du défi. */
function StartPause({ data: { rival, pauses, days }, last, today }: { data: DuelData; last: string; today: string }) {
  const note = (from: string) => {
    const number = duelDay(today, pauses)
    if (from === today && typeof number === 'number' && isHeld(days.find((d) => d.date === today), number))
      return `Ta journée est tenue. Si ${rivalName(rival)} a aussi tenu la sienne, mettez tous les deux le défi en pause demain. Sinon, garde ce jour${NBSP}: tes pompes seront à refaire à la reprise.`
    if (days.some((d) => d.date >= from && d.date <= today && (countOf(d) || d.videoSent || d.videoReceived)))
      return `Ce qui est noté depuis ce jour ne comptera plus${NBSP}: ces pompes seront à refaire à la reprise.`
  }
  const min = pauseFloor(pauses)
  // Une pause plus ancienne a été supprimée : la dernière est maintenant après la fin.
  if (min > last) return <p>Pour ajouter une pause, supprime d’abord la dernière.</p>
  return (
    <section className="duel-hero" aria-label="Mettre en pause">
      <p>{`Préviens ${rivalName(rival)} le jour même. Le défi s’arrête pour vous deux et personne ne perd.`}</p>
      <p>À la reprise, vous repartez au même nombre et la date de fin recule d’autant. Notez les mêmes dates dans vos deux applis.</p>
      <DateForm
        label="Premier jour sans pompes"
        action="Mettre en pause ce jour-là"
        min={min}
        max={last}
        today={today}
        save={startPause}
        note={note}
        help={pauses.length ? ' Pour une pause plus ancienne, supprime d’abord la dernière.' : ''}
      />
    </section>
  )
}

const EndPause = ({ from, number, today }: { from: string; number: number; today: string }) => (
  <section className="duel-hero" aria-label="Reprendre">
    <p className="duel-day">{`En pause depuis le ${dayName(from, today)}`}</p>
    <p>{`Vous repartez au jour ${number}${NBSP}: ${pushUps(number)}.`}</p>
    <DateForm label="Jour de la reprise" action="Reprendre ce jour-là" min={from} max={today} today={today} save={endPause} />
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
      {now.kind === 'day' && <StartPause data={data} last={today} today={today} />}
      {now.kind === 'over' && <StartPause key={duelEnd(data.pauses)} data={data} last={duelEnd(data.pauses)} today={today} />}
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
      <BackLink to={lastDuelPage()} />
      <h1>Blessé ou malade</h1>
      {data && <Pause data={data} today={today} />}
    </main>
  )
}
