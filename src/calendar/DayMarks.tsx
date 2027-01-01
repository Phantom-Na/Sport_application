import type { Item } from './calendar'
import { SPORTS } from './format'

/** La case d'un jour : chaque sport fait en couleur pleine, chaque sport prévu en pointillés ; ce qui n'a pas été fait n'y est plus. */
export function DayMarks({ date, items }: { date: string; items: Item[] }) {
  const marks = [...new Set(items.filter((i) => i.state !== 'missed').map((i) => `${i.sport} ${i.state}`))].map((mark) => {
    const [sport, state] = mark.split(' ') as [Item['sport'], Item['state']]
    return { mark, state, ...SPORTS[sport] }
  })
  const [only] = marks
  return (
    <span className={`cal-marks ${marks.length > 1 ? 'shared' : only ? `${only.state} ${only.theme}` : ''}`}>
      {marks.map(({ mark, state, theme, Icon }) => (
        <span key={mark} className={`cal-mark ${state} ${theme}`}>
          {/* À trois et plus, les bandes sont trop fines pour un dessin. */}
          {marks.length < 3 && <Icon size={21} />}
        </span>
      ))}
      <b>{Number(date.slice(8))}</b>
    </span>
  )
}

export const WeekLetters = () => (
  <span className="cal-letters" aria-hidden="true">{[...'LMMJVSD'].map((letter, i) => <span key={i}>{letter}</span>)}</span>
)
