import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { fmtInt } from '../journal/format'
import { addDays, toLocalDateKey, weekdayMondayFirst } from '../lib/dates'
import { useNow } from '../lib/useNow'
import { useTargets } from '../profile/profileRepo'
import { loadWeek } from './weekSummary'

const WEEKDAYS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']

const dayLabel = (date: string) => `${WEEKDAYS[weekdayMondayFirst(date)]} ${Number(date.slice(8, 10))}`

function MiniBar({ value, target, className = '' }: { value: number; target: number; className?: string }) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0
  return (
    <div className="bar" aria-hidden="true">
      <div className={`bar-fill ${className}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Le Journal d'un jour ; aujourd'hui sans date, pour qu'une appli laissée ouverte la nuit montre le nouveau jour. */
const dayLink = (date: string, today: string) => (date === today ? ROUTES.today : `${ROUTES.today}?d=${date}`)

export function WeekPage({ endDate }: { endDate: string }) {
  const days = useLiveQuery(() => loadWeek(endDate), [endDate])
  const targets = useTargets()
  const today = toLocalDateKey(useNow())
  const loggedCount = days?.filter((d) => d.logged).length ?? 0

  return (
    <main className="page">
      <BackLink to={dayLink(endDate, today)} />
      <PageHeader title="7 derniers jours" from={`${ROUTES.week}?d=${endDate}`} />
      <p className="muted">
        Du {dayLabel(addDays(endDate, -6))} au {dayLabel(endDate)} · {loggedCount}/7 jours notés
      </p>
      <ul className="list week-list">
        {days?.map((d) => (
          <li key={d.date}>
            <a className="week-day" href={`#${dayLink(d.date, today)}`}>
              <span className="week-day-name">{dayLabel(d.date)}</span>
              {d.logged ? (
                <span className="week-day-values">
                  <span>{targets ? `${fmtInt(d.kcal)} / ${fmtInt(targets.kcal)} kcal` : `${fmtInt(d.kcal)} kcal`}</span>
                  {targets && <MiniBar value={d.kcal} target={targets.kcal} />}
                  <span className="muted small">{targets ? `P ${fmtInt(d.protein)} / ${targets.protein} g` : `P ${fmtInt(d.protein)} g`}</span>
                  {targets && <MiniBar value={d.protein} target={targets.protein} className="prot" />}
                </span>
              ) : (
                <span className="muted">non noté</span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
