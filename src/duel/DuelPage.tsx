import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink, Chevron, PageHeader, lastJournal } from '../app/nav'
import { ROUTES, navigate, replaceWith } from '../app/router'
import type { DuelDay } from '../db/types'
import { addDays, toLocalDateKey } from '../lib/dates'
import { NBSP, spoken } from '../lib/text'
import { useNow } from '../lib/useNow'
import { fmt, plural } from '../workout/format'
import { DUEL_DAYS, DUEL_START, DUEL_TOTAL, countOf, duelDay, duelEnd, duelStats, neighbour, yearMonths, type CellState, type DuelData, type DuelMonth } from './duel'
import { LIMIT, capital, dayMonth, dayName, duelNow, missingText, monthName, pushUps, rivalName } from './format'
import { addPushUps, readDuel, setRival, setVideo, undoPushUps } from './duelRepo'

const dayHref = (date: string, today: string) => (date === today ? ROUTES.duel : `${ROUTES.duel}?d=${date}`)
/** La page du défi, son calendrier ouvert sur le mois de ce jour ; sans `?m=`, il suit le mois d'aujourd'hui. */
const monthHref = (date: string, today: string) => (date.slice(0, 7) === today.slice(0, 7) ? ROUTES.duel : `${ROUTES.duel}?m=${date.slice(0, 7)}`)

/** Un grand nombre et la suite : « 20 / 45 pompes ». */
const Count = ({ big, rest, long = false }: { big: number; rest: string; long?: boolean }) => (
  <p className={long ? 'duel-count long' : 'duel-count'} role="status">
    <b>{big}</b> <span>{rest}</span>
  </p>
)

const Bar = ({ share }: { share: number }) => (
  <div className="bar" aria-hidden="true">
    <div className="bar-fill" style={{ width: `${Math.min(100, Math.floor(share * 100))}%` }} />
  </div>
)

export const DuelLink = ({ href, title, text }: { href: string; title: string; text: string }) => (
  <a className="duel-link" href={`#${href}`}>
    <span>
      <strong>{title}</strong> <small>{text}</small>
    </span>
    <span className="hub-chevron" aria-hidden="true">›</span>
  </a>
)

interface DayProps {
  data: DuelData
  date: string
  number: number
  today: string
}

/** Les pompes d'un jour, à noter ou à corriger, et les flèches vers les autres jours. */
function DayCard({ data, date, number, today }: DayProps) {
  const day = data.days.find((d) => d.date === date)
  const done = Math.min(countOf(day), number)
  const finished = done >= number
  const go = (dir: -1 | 1) => {
    const to = neighbour(date, dir, data.pauses, today)
    return { disabled: !to, onClick: () => to && navigate(dayHref(to, today)) }
  }
  return (
    <section className="duel-hero" aria-label="Le jour">
      <div className="duel-head">
        <p className="duel-day">
          <strong>{`Jour ${number} sur ${DUEL_DAYS}`}</strong> <span>{dayName(date, today)}</span>
        </p>
        <div className="day-buttons">
          <button type="button" aria-label="Jour précédent" {...go(-1)}><Chevron dir="left" /></button>
          <button type="button" aria-label="Jour suivant" {...go(1)}><Chevron dir="right" /></button>
        </div>
      </div>
      <Count big={done} rest={`/ ${pushUps(number)}`} />
      <Bar share={done / number} />
      <div className="duel-add">
        {[5, 10, 20].map((n) => (
          <button key={n} type="button" disabled={finished} onClick={() => addPushUps(date, n)}>{`+${n}`}</button>
        ))}
      </div>
      <button type="button" className="primary duel-all" disabled={finished} onClick={() => addPushUps(date)}>
        {finished ? `${pushUps(number)} ${number > 1 ? 'faites' : 'faite'}` : 'Tout est fait'}
      </button>
      {/* Toujours à sa place, même sans rien à annuler : les cases en dessous ne bougent pas. */}
      <button type="button" className="link-button duel-undo" style={day?.sets.length ? undefined : { visibility: 'hidden' }} onClick={() => undoPushUps(date)}>
        Annuler la dernière série
      </button>
    </section>
  )
}

/** Deux moitiés à toucher : la mienne devient blanche, celle de l'autre rouge. */
function Videos({ day, rival, date, number, today }: { day: DuelDay | undefined; rival: string | undefined; date: string; number: number; today: string }) {
  // La vidéo montre toutes les pompes du jour : après elles. Cochée juste après minuit, elle ne se pose pas sur le nouveau jour.
  const early = !day?.videoSent && countOf(day) < number
  const half = (video: 'videoSent' | 'videoReceived', who: string, done: string, todo: string, disabled = false) => (
    <label className={`duel-video ${video}${day?.[video] ? ' done' : ''}`}>
      <input
        type="checkbox" aria-label={`${who}${NBSP}: vidéo ${done.toLowerCase()}`} aria-describedby={video}
        checked={!!day?.[video]} disabled={disabled} onChange={(e) => setVideo(date, video, e.target.checked)}
      />
      <strong>{who}</strong> <small id={video}>{day?.[video] ? done : todo}</small>
    </label>
  )
  return (
    <section aria-labelledby="duel-videos">
      <div className="duel-videos-head">
        <h2 id="duel-videos">Les vidéos</h2>
        {date === today && <> <small>{`avant ${LIMIT}`}</small></>}
      </div>{' '}
      <div className="duel-videos">
        {half('videoSent', 'Moi', 'Envoyée', early ? 'Après mes pompes' : date === today ? 'À envoyer' : 'Pas envoyée', early)}{' '}
        {half('videoReceived', capital(rivalName(rival)), 'Reçue', date === today ? 'Pas encore reçue' : 'Pas reçue')}
      </div>
    </section>
  )
}

/** Le prénom de l'autre : une case tant qu'il manque, puis une ligne pour le corriger. */
function Rival({ rival }: { rival: string | undefined }) {
  const [name, setName] = useState<string>()
  if (rival && name === undefined)
    return (
      <button type="button" className="duel-link" onClick={() => setName(rival)}>
        <span>
          <strong>{`Contre ${rival}`}</strong> <small>Changer le prénom</small>
        </span>
        <span className="hub-chevron" aria-hidden="true">›</span>
      </button>
    )
  const save = async () => {
    await setRival(name ?? '')
    setName(undefined)
  }
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <label htmlFor="duel-rival">Prénom de l’autre</label>
      <div className="duel-rival">
        <input id="duel-rival" autoFocus={!!rival} maxLength={20} autoComplete="off" value={name ?? ''} onChange={(e) => setName(e.target.value)} />
        <button type="submit" disabled={!rival && !name?.trim()}>Enregistrer</button>
      </div>
      <p className="muted small">Il reste sur ton téléphone.</p>
    </form>
  )
}

/** Un mois en grand, celui d'aujourd'hui ou le dernier du défi ; les flèches remontent jusqu'au départ. */
function Month({ months, chosen, rival, today }: { months: DuelMonth[]; chosen: string | null; rival: string | undefined; today: string }) {
  const begun = months.filter((m) => m.cells[0].date <= today)
  const at = begun.findIndex((m) => m.cells[0].date.slice(0, 7) === chosen)
  const shown = at < 0 ? begun.length - 1 : at
  const { offset, cells } = begun[shown]
  const go = (to: number) => replaceWith(monthHref(begun[to].cells[0].date, today))
  const words: Record<Exclude<CellState, 'next'>, string> = {
    both: 'les deux vidéos sont là', sent: `la mienne est envoyée, j’attends ${rivalName(rival)}`, missing: 'il manque mes pompes ou ma vidéo', paused: 'pause',
  }
  const anyPause = months.some((m) => m.cells.some((c) => c.state === 'paused'))
  return (
    <section className="card duel-month" aria-labelledby="duel-month">
      <div className="duel-month-head">
        <h2 id="duel-month">{monthName(cells[0].date)}</h2>
        <div className="day-buttons">
          <button type="button" aria-label="Mois précédent" disabled={shown === 0} onClick={() => go(shown - 1)}><Chevron dir="left" /></button>
          <button type="button" aria-label="Mois suivant" disabled={shown === begun.length - 1} onClick={() => go(shown + 1)}><Chevron dir="right" /></button>
        </div>
      </div>
      <div className="month-days" aria-hidden="true">{[...'LMMJVSD'].map((day, i) => <span key={i}>{day}</span>)}</div>
      <div className="month">
        {Array.from({ length: offset }, (_, i) => <i key={i} className="off" />)}
        {cells.map(({ date, state }) => {
          const inside = <><b>{Number(date.slice(8))}</b>{state !== 'next' && <> <span className="sr-only">{words[state]}</span></>}</>
          return date < today && state !== 'paused'
            ? <a key={date} className={state} href={`#${dayHref(date, today)}`}>{inside}</a>
            : <span key={date} className={state} aria-current={date === today ? 'date' : undefined}>{inside}</span>
        })}
      </div>
      <ul className="month-key">
        {(['both', 'sent', 'missing', 'paused'] as const).map((state) => (state !== 'paused' || anyPause) && <li key={state}><i className={state} />{capital(words[state])}</li>)}
      </ul>
    </section>
  )
}

/** Un carré par jour ; toucher un jour passé l'ouvre. Le mois, les flèches du jour et « à vérifier » mènent aux mêmes pages sans viser. */
function Year({ months, today, held, total }: { months: DuelMonth[]; today: string; held: number; total: number }) {
  const open = (target: EventTarget) => {
    const date = target instanceof HTMLElement && target.dataset.date
    if (date) navigate(dayHref(date, today))
  }
  return (
    <>
      <h2 id="duel-year">L’année</h2>
      <section className="card" aria-labelledby="duel-year">
        <p className="duel-total">
          <b>{fmt(total)}</b> <span className="muted">{`${total > 1 ? 'pompes' : 'pompe'} sur ${fmt(DUEL_TOTAL)}`}</span>
        </p>
        <div className="year" role="img" aria-label={spoken(`${plural(held, 'jour')} ${held > 1 ? 'tenus' : 'tenu'}`)} onClick={(e) => open(e.target)}>
          {months.map(({ name, offset, cells }) => (
            <div key={name}>
              <p>{name}</p>
              <div>
                {Array.from({ length: offset }, (_, i) => <i key={i} className="off" />)}
                {cells.map(({ date, state }) => <i key={date} className={state} data-date={date < today && state !== 'paused' ? date : undefined} />)}
              </div>
            </div>
          ))}
        </div>
        <p className="muted small">{`Mêmes couleurs que le mois.${DUEL_START < today ? ' Touche un jour passé pour le corriger.' : ''}`}</p>
      </section>
    </>
  )
}

/** Où en est le défi quand il n'y a rien à noter : avant le départ, en pause, après la fin. */
function StateCard({ data, now, today, held }: { data: DuelData; now: Exclude<ReturnType<typeof duelNow>, { kind: 'day' }>; today: string; held: number }) {
  if (now.kind === 'before')
    return (
      <section className="duel-hero" aria-label="Le jour">
        <p className="duel-day">{`Départ le ${dayName(DUEL_START, today)}`}</p>
        <Count big={now.left} rest={`${now.left > 1 ? 'jours' : 'jour'} avant le départ`} long />
        <p>1 pompe le premier jour, puis une de plus chaque jour.</p>
      </section>
    )
  if (now.kind === 'paused')
    return (
      <section className="duel-hero" aria-label="Le jour">
        <p className="duel-day">{`En pause depuis le ${dayName(now.from, today)}`}</p>
        <Count big={now.number} rest={`${now.number > 1 ? 'pompes' : 'pompe'} à la reprise`} long />
        <a className="button-link primary" href={`#${ROUTES.duelPause}`}>Reprendre le défi</a>
      </section>
    )
  return (
    <section className="duel-hero" aria-label="Le jour">
      <p className="duel-day">{`Défi terminé le ${dayName(duelEnd(data.pauses), today)}`}</p>
      <Count big={held} rest={`/ ${plural(DUEL_DAYS, 'jour')}`} />
      <Bar share={held / DUEL_DAYS} />
    </section>
  )
}

function Duel({ data, today, month }: { data: DuelData; today: string; month: string | null }) {
  const { rival } = data
  const now = duelNow(data, today)
  const pauseLine =
    now.kind === 'paused' ? `En pause depuis le ${dayMonth(now.from, today)}` : now.kind === 'over' ? 'Ajouter ou corriger une pause' : 'Mettre le défi en pause pour vous deux'
  const { mine, theirs, total, toCheck } = duelStats(data, today)
  const last = toCheck.at(-1)
  const months = yearMonths(data, today)
  return (
    <>
      {now.kind === 'day' ? (
        <>
          <DayCard data={data} date={today} number={now.number} today={today} />
          <Videos day={now.day} rival={rival} date={today} number={now.number} today={today} />
        </>
      ) : (
        <StateCard data={data} now={now} today={today} held={mine} />
      )}
      {!rival && <Rival rival={rival} />}
      {now.kind !== 'before' && (
        <>
          <div className="versus" role="group" aria-label="Jours tenus">
            <div><small>Moi</small> <b>{plural(mine, 'jour')}</b></div>{' '}
            <div><small>{capital(rivalName(rival))}</small> <b>{plural(theirs, 'jour')}</b></div>
          </div>
          {last && <DuelLink href={dayHref(last, today)} title={`${plural(toCheck.length, 'jour')} à vérifier`} text={missingText(data, last, today)} />}
          <Month months={months} chosen={month} rival={rival} today={today} />
          <Year months={months} today={today} held={mine} total={total} />
        </>
      )}
      <DuelLink href={ROUTES.duelRules} title="Les règles du contrat" text="Vidéo, restaurant, cas particuliers" />
      {now.kind !== 'before' && <DuelLink href={ROUTES.duelPause} title={`Blessé ou malade${NBSP}?`} text={pauseLine} />}
      {rival && <Rival rival={rival} />}
    </>
  )
}

/** Un jour passé, pour corriger un oubli de saisie. */
const PastDay = ({ data, date, number, today }: DayProps) => (
  <>
    <DayCard data={data} date={date} number={number} today={today} />
    <Videos day={data.days.find((d) => d.date === date)} rival={data.rival} date={date} number={number} today={today} />
    <p className="muted small">Pour un oubli dans l’appli seulement{NBSP}: le contrat ne permet pas de rattraper un jour.</p>
  </>
)

/** Le numéro du jour demandé par l'adresse, s'il est passé et compte dans le défi. */
function pastNumber(date: string | null, data: DuelData, today: string): number | undefined {
  if (!date || addDays(date, 0) !== date || date >= today) return undefined
  const number = duelDay(date, data.pauses)
  return typeof number === 'number' ? number : undefined
}

/** Défi 365 pompes : le jour, les vidéos, toi et l'autre, le mois (`?m=`), l'année et les règles ; ou un jour passé (`?d=`). */
export function DuelPage({ params }: { params: URLSearchParams }) {
  const data = useLiveQuery(readDuel, [])
  const today = toLocalDateKey(useNow())
  const date = params.get('d')
  const past = data && pastNumber(date, data, today)
  const month = params.get('m')
  return (
    <main className="page duel-theme" aria-busy={data ? undefined : true}>
      <BackLink to={past ? monthHref(date!, today) : lastJournal()} />
      <PageHeader title={past ? `Jour ${past}` : `365${NBSP}pompes`} from={past ? dayHref(date!, today) : month ? monthHref(month, today) : ROUTES.duel} />
      {data && (past ? <PastDay data={data} date={date!} number={past} today={today} /> : <Duel data={data} today={today} month={month} />)}
    </main>
  )
}
