import { ROUTES } from '../app/router'
import { addDays, weekStartKey } from '../lib/dates'
import { plural } from '../workout/format'
import { itemsBetween, totals, type CalendarData } from './calendar'
import { DayMarks, WeekLetters } from './DayMarks'

/** En tête de Sport : la semaine en sept cases, et l'entrée du calendrier. */
export function CalendarCard({ data, today }: { data: CalendarData; today: string }) {
  const monday = weekStartKey(today)
  const items = itemsBetween(data, monday, addDays(monday, 6), today)
  const { done, planned } = totals(items)
  const parts = [done && `${plural(done, 'séance')} ${done > 1 ? 'faites' : 'faite'}`, planned && (done ? plural(planned, 'prévue') : `${plural(planned, 'séance')} ${planned > 1 ? 'prévues' : 'prévue'}`)].filter(Boolean)
  return (
    <a className="cal-strip" href={`#${ROUTES.calendar}`}>
      <span className="cal-strip-head">
        <span className="hub-text">
          <strong>Calendrier</strong> <span>{parts.length ? `${parts.join(', ')} cette semaine` : 'Rien cette semaine pour l’instant'}</span>
        </span>
        <span className="hub-chevron" aria-hidden="true">›</span>
      </span>
      <span aria-hidden="true">
        <WeekLetters />
        <span className="cal-month">
          {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((date) => (
            <span key={date} className={date > today ? 'later' : ''} aria-current={date === today ? 'date' : undefined}>
              <DayMarks date={date} items={items.filter((i) => i.date === date)} />
            </span>
          ))}
        </span>
      </span>
    </a>
  )
}
