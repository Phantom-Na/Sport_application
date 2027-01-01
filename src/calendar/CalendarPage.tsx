import { useEffect, useRef, useState } from 'react'
import { BackLink, Chevron, PageHeader } from '../app/nav'
import { ROUTES, dateParam, replaceWith } from '../app/router'
import { capital, dayName } from '../duel/format'
import { addDays, toLocalDateKey, weekStartKey, weekdayMondayFirst } from '../lib/dates'
import { spoken } from '../lib/text'
import { useNow } from '../lib/useNow'
import { formatMinutes, plural } from '../workout/format'
import { useProgramData } from '../workout/useProgramData'
import { HOUR_PX, blocksOf, doneItems, firstDate, hoursOf, itemsBetween, totals, upcoming, type CalendarData, type Item } from './calendar'
import { DayMarks, WeekLetters } from './DayMarks'
import { SPORTS, VIEWS, calendarRoute, hoursText, planRoute, viewOf, weekName, type View } from './format'

interface ViewProps {
  data: CalendarData
  view: View
  day: string
  today: string
}
interface GridProps extends ViewProps {
  onPick: (date: string) => void
}

const byDate = (items: Item[]) => {
  const days = new Map<string, Item[]>()
  for (const item of items) days.set(item.date, [...(days.get(item.date) ?? []), item])
  return days
}
const range = (first: string, count: number) => Array.from({ length: count }, (_, i) => addDays(first, i))

/** « Mardi 8 décembre. Fait : Musculation. Prévu : Vélo. » : ce que dit la case d'un jour. */
function dayLabel(date: string, items: Item[], today: string): string {
  const names = (state: Item['state']) => [...new Set(items.filter((i) => i.state === state).map((i) => SPORTS[i.sport].name))].join(', ')
  const words = { done: 'Fait', planned: 'Prévu', missed: 'Prévu, pas fait' }
  const said = (['done', 'planned', 'missed'] as const).filter(names).map((state) => `${words[state]} : ${names(state)}.`)
  return [`${capital(dayName(date, today))}${date === today ? ', aujourd’hui' : ''}${said.length ? '.' : ''}`, ...said].join(' ')
}

function Total({ items }: { items: Item[] }) {
  const { done, minutes, planned } = totals(items)
  const count = (n: number, word: string) => {
    const [figure, rest] = plural(n, word).split('\u00a0')
    return <span><b>{figure}</b>{`\u00a0${rest}`}</span>
  }
  return (
    <p className="cal-total">
      {done > 0 && <>{count(done, 'séance')} · <span><b>{formatMinutes(minutes)}</b> de sport</span></>}
      {done > 0 && planned > 0 && ' · '}
      {planned > 0 && count(planned, 'prévue')}
      {done + planned === 0 && 'Aucune séance'}
    </p>
  )
}

/** Le titre de la période, ses flèches et ses totaux. Aller ailleurs ouvre son premier jour, ou aujourd'hui s'il y est. */
function PeriodHead({ title, unit, items, previous, next, view, today }: { title: string; unit: string; items: Item[]; previous: string | null; next: string; view: View; today: string }) {
  const go = (to: string) => replaceWith(calendarRoute(view, to, today))
  return (
    <>
      <div className="cal-head">
        <h2>{title}</h2>
        <div className="day-buttons">
          <button type="button" aria-label={`${unit} précédent${unit === 'Semaine' ? 'e' : ''}`} aria-disabled={!previous} onClick={() => previous && go(previous)}><Chevron dir="left" /></button>
          <button type="button" aria-label={`${unit} suivant${unit === 'Semaine' ? 'e' : ''}`} onClick={() => go(next)}><Chevron dir="right" /></button>
        </div>
      </div>
      <Total items={items} />
    </>
  )
}

const dayButton = (date: string, items: Item[], { day, today, onPick }: GridProps) => ({
  type: 'button' as const,
  'aria-label': spoken(dayLabel(date, items, today)),
  'aria-pressed': date === day,
  'aria-current': date === today ? ('date' as const) : undefined,
  onClick: () => onPick(date),
})

function Month(props: GridProps) {
  const { data, view, day, today } = props
  const first = `${day.slice(0, 7)}-01`
  const next = `${addDays(first, 31).slice(0, 7)}-01`
  const before = `${addDays(first, -1).slice(0, 7)}-01`
  const open = (month: string) => (month.slice(0, 7) === today.slice(0, 7) ? today : month)
  const items = itemsBetween(data, first, addDays(next, -1), today)
  const days = byDate(items)
  const title = capital(new Date(`${first}T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))
  return (
    <section className="card cal-card" aria-label="Le mois">
      <PeriodHead title={title} unit="Mois" items={items} previous={firstDate(data, today) < first ? open(before) : null} next={open(next)} view={view} today={today} />
      <WeekLetters />
      <div className="cal-month">
        {Array.from({ length: weekdayMondayFirst(first) }, (_, i) => <i key={i} />)}
        {range(first, Number(addDays(next, -1).slice(8))).map((date) => {
          const list = days.get(date) ?? []
          return <button key={date} className={date > today ? 'later' : ''} {...dayButton(date, list, props)}><DayMarks date={date} items={list} /></button>
        })}
      </div>
    </section>
  )
}

function Week(props: GridProps) {
  const { data, view, day, today } = props
  const monday = weekStartKey(day)
  const open = (to: string) => (to === weekStartKey(today) ? today : to)
  const items = itemsBetween(data, monday, addDays(monday, 6), today)
  const shown = items.filter((i) => i.state !== 'missed')
  const hours = hoursOf(shown)
  const [from, to] = hours
  const days = byDate(items)
  return (
    <section className="card cal-card" aria-label="La semaine">
      <PeriodHead title={weekName(monday, today)} unit="Semaine" items={items} previous={firstDate(data, today) < monday ? open(addDays(monday, -7)) : null} next={open(addDays(monday, 7))} view={view} today={today} />
      <div className="cal-week">
        <div className="cal-hours" aria-hidden="true">
          {Array.from({ length: Math.ceil((to - from) / 2) }, (_, i) => <span key={i} style={{ top: i * 2 * HOUR_PX }}>{`${from + i * 2}\u00a0h`}</span>)}
        </div>
        {range(monday, 7).map((date, i) => {
          const list = days.get(date) ?? []
          return (
            <button key={date} {...dayButton(date, list, props)}>
              <span className="cal-weekday">{'LMMJVSD'[i]}<b>{Number(date.slice(8))}</b></span>
              <span className="cal-column" style={{ height: (to - from) * HOUR_PX, backgroundSize: `100% ${2 * HOUR_PX}px` }}>
                {blocksOf(list.filter((i) => i.state !== 'missed'), hours).map(({ item, top, height, lane, lanes }) => {
                  const { theme, Icon } = SPORTS[item.sport]
                  return (
                    <span key={`${item.state} ${item.id}`} className={`cal-block ${item.state} ${theme}`} style={{ top, height, left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` }}>
                      {lanes < 3 && <Icon size={17} />}
                    </span>
                  )
                })}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** Une séance : faite, elle ouvre sa page ; prévue, son formulaire. */
function Row({ item, view, day, today }: { item: Item } & Omit<ViewProps, 'data'>) {
  const { name, theme, Icon, doneHref } = SPORTS[item.sport]
  const href = item.state === 'done' ? doneHref(item.id, calendarRoute(view, day, today)) : `#${planRoute(view, item.date, today, item.id)}`
  return (
    <a className={`cal-row ${item.state} ${theme}`} href={href}>
      <span className="sport-icon"><Icon size={25} /></span>
      <span className="cal-what">
        <strong>{name}</strong>
        <span>{item.state === 'done' ? item.detail : item.state === 'planned' ? 'Prévu' : 'Prévu, pas fait'}</span>
      </span>
      <span className="cal-when">
        <strong>{hoursText(item)}</strong>
        <span>{formatMinutes(item.minutes)}</span>
      </span>
    </a>
  )
}

const AddLink = ({ view, day, today }: Omit<ViewProps, 'data'>) => <a className="cal-add" href={`#${planRoute(view, day, today)}`}>+ Prévoir un entraînement</a>

/** Les séances du jour choisi, sous le mois ou la semaine. */
function Day({ data, panel, ...where }: ViewProps & { panel: React.Ref<HTMLElement> }) {
  const { day, today } = where
  const items = itemsBetween(data, day, day, today)
  const { done, minutes } = totals(items)
  return (
    <section ref={panel} className="cal-day" aria-labelledby="cal-day">
      <div className="cal-day-head">
        <h2 id="cal-day">{capital(dayName(day, today))}</h2>
        {day === today ? <span>aujourd’hui</span> : done > 0 && <span>{`${formatMinutes(minutes)} en tout`}</span>}
      </div>
      {items.map((item) => <Row key={`${item.state} ${item.id}`} item={item} {...where} />)}
      {items.length === 0 && <p className="muted">Rien ce jour-là.</p>}
      <AddLink {...where} />
    </section>
  )
}

/** Des séances rangées par jour, la date à gauche ; le mois aussi quand ce n'est pas celui d'aujourd'hui. */
function Book({ title, side, items, note, box, ...where }: { title: string; side: string; items: Item[]; note?: React.ReactNode; box?: React.Ref<HTMLElement> } & Omit<ViewProps, 'data'>) {
  return (
    <section ref={box} className="cal-book" aria-label={title}>
      <div className="cal-day-head"><h2>{title}</h2><span>{side}</span></div>
      {[...byDate(items)].map(([date, list]) => {
        const at = new Date(`${date}T12:00:00`)
        return (
          <div key={date} className="cal-dated">
            <p>
              <small>{at.toLocaleDateString('fr-FR', { weekday: 'short' })}</small> <b>{at.getDate()}</b>
              {date.slice(0, 7) !== where.today.slice(0, 7) && <> <small>{at.toLocaleDateString('fr-FR', { month: 'short' })}</small></>}
            </p>
            <div>{list.map((item) => <Row key={`${item.state} ${item.id}`} item={item} {...where} />)}</div>
          </div>
        )
      })}
      {note}
    </section>
  )
}

const SOON = 3
const WEEKS = 4

function List({ data, ...where }: ViewProps) {
  const { today } = where
  const [allSoon, setAllSoon] = useState(false)
  const [weeks, setWeeks] = useState(WEEKS)
  const book = useRef<HTMLElement>(null)
  // Le bouton touché disparaît : le focus passe à la première séance qu'il a montrée.
  useEffect(() => {
    if (allSoon) book.current?.querySelectorAll('a')[SOON]?.focus({ preventScroll: true })
  }, [allSoon])
  const soon = upcoming(data, today)
  const rest = soon.length - SOON
  const past = new Map<string, Item[]>()
  for (const item of doneItems(data).sort((a, b) => b.date.localeCompare(a.date) || a.from - b.from)) {
    const monday = weekStartKey(item.date)
    past.set(monday, [...(past.get(monday) ?? []), item])
  }
  const repeats = soon.some((i) => data.plans.some((p) => p.id === i.id && p.weekly))
  return (
    <>
      <AddLink {...where} />
      <Book
        box={book}
        title="À venir"
        side={soon.length ? plural(soon.length, 'prévue') : ''}
        items={allSoon ? soon : soon.slice(0, SOON)}
        {...where}
        note={
          soon.length === 0 ? <p className="muted">Rien de prévu.</p>
          : !allSoon && rest > 0 ? <button type="button" className="link-button cal-more" onClick={() => setAllSoon(true)}>{rest === 1 ? 'Voir la suivante' : `Voir les ${rest} suivantes`}</button>
          : repeats && <p className="muted">Ce qui se répète est montré 4 semaines à l’avance.</p>
        }
      />
      {[...past].slice(0, weeks).map(([monday, items]) => {
        const { done, minutes } = totals(items)
        return <Book key={monday} title={monday === weekStartKey(today) ? 'Cette semaine' : weekName(monday, today)} side={`${plural(done, 'séance')} · ${formatMinutes(minutes)}`} items={items} {...where} />
      })}
      {past.size > weeks && <button type="button" className="wide" onClick={() => setWeeks(weeks + 2 * WEEKS)}>Voir les semaines d’avant</button>}
      {past.size === 0 && <p className="muted">Tes séances arrivent ici toutes seules, dès que tu les notes.</p>}
    </>
  )
}

/** Tous les sports sur un calendrier, au mois, à la semaine ou en liste : ce qui est fait, et ce qui est prévu. */
export function CalendarPage({ params }: { params: URLSearchParams }) {
  const data = useProgramData()
  const today = toLocalDateKey(useNow())
  const view = viewOf(params)
  const asked = params.has('d') ? dateParam(params) : today
  // Un jour qui n'existe pas (31 février) ouvre aujourd'hui.
  const day = addDays(asked, 0) === asked ? asked : today
  const shown = data && { data, view, day, today }
  const panel = useRef<HTMLElement>(null)
  const picked = useRef(false)
  // Le détail est sous la grille, souvent hors de l'écran : toucher un jour l'y amène.
  const reveal = () => panel.current?.scrollIntoView?.({ block: 'nearest' })
  const pick = (date: string) => {
    if (date === day) return reveal()
    picked.current = true
    replaceWith(calendarRoute(view, date, today))
  }
  useEffect(() => {
    if (picked.current) reveal()
    picked.current = false
  }, [day])
  return (
    <main className="page" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.sport} />
      <PageHeader title="Calendrier" from={calendarRoute(view, day, today)} />
      <div className="cal-views" role="group" aria-label="Affichage">
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <button key={v} type="button" aria-pressed={v === view} onClick={() => replaceWith(calendarRoute(v, day, today))}>{VIEWS[v]}</button>
        ))}
      </div>
      {shown && (view === 'liste' ? <List {...shown} /> : <>{view === 'mois' ? <Month {...shown} onPick={pick} /> : <Week {...shown} onPick={pick} />}<Day {...shown} panel={panel} /></>)}
    </main>
  )
}
