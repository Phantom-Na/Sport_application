import { useEffect, type ReactNode } from 'react'
import { safeReturn } from '../app/nav'
import { navigate, replaceWith } from '../app/router'
import type { Run } from '../db/types'
import { toLocalDateKey, weekStartKey } from '../lib/dates'
import { useNow } from '../lib/useNow'
import { useCelebrated } from '../workout/Celebration'
import { longDate } from '../workout/format'
import { useProgramData, type ProgramData } from '../workout/useProgramData'
import type { Beaten } from './records'
import { kmWeek } from './format'
import { weekMeters, type Outing } from './runs'
import { WeekLine, type Week } from './WeekLine'

/** Ce qu'il faut au bilan d'une sortie ; `undefined` pendant le chargement, ou si elle n'existe plus. */
export function useOuting<T extends Outing>(params: URLSearchParams, home: string, pick: (data: ProgramData) => { outings: T[]; goal: number }) {
  const data = useProgramData()
  const today = toLocalDateKey(useNow())
  const id = params.get('id')
  const back = safeReturn(params.get('retour'), home)
  const picked = data && pick(data)
  const outing = picked?.outings.find((o) => o.id === id)
  // Le retour en arrière après une suppression repasse par ici : il n'y a plus rien à montrer.
  const gone = !!data && !outing
  useEffect(() => {
    if (gone) replaceWith(back)
  }, [gone, back])
  if (!picked || !outing) return undefined
  const { outings } = picked
  return {
    outing,
    outings,
    /** Les mêmes sans elle : ce qu'elle a fait franchir. */
    others: outings.filter((o) => o !== outing),
    /** Elle vient d'être notée. */
    fresh: params.has('nouveau'),
    back,
    isToday: outing.date === today,
    day: longDate(`${outing.date}T12:00:00`, new Date(`${today}T12:00:00`)),
    thisWeek: weekStartKey(outing.date) === weekStartKey(today),
    /** L'objectif de cette semaine-ci. */
    goal: picked.goal,
  }
}

/** Kilomètres et objectif de la semaine d'une sortie ; une semaine passée garde l'objectif d'alors. */
export function kmWeekOf<T extends Run>({ outing, outings, thisWeek, goal }: { outing: T; outings: T[]; thisWeek: boolean; goal: number }) {
  const meters = weekMeters(outings, outing.date)
  const goalKm = thisWeek ? goal : outing.weeklyGoalKm
  return { meters, goalKm, week: kmWeek(meters, goalKm) }
}

type Done = NonNullable<ReturnType<typeof useOuting>>

interface OutingDoneProps {
  done: Done
  theme: string
  form: string
  words: { saved: string; of: string; yours: string }
  /** Les chiffres de la sortie : [« 8 », « km »]… */
  stats: [value: string, unit: string][]
  week: Week & { won: boolean; text: string }
  children: ReactNode
  /** La fête d'une étape que cette sortie a fait franchir, par-dessus ; `false` si elle n'en franchit pas. */
  party: false | ((close: () => void) => ReactNode)
}

/** Bilan d'une sortie : ses chiffres, ce qui change d'un sport à l'autre, puis sa semaine. */
export function OutingDone({ done, theme, form, words, stats, week, children, party }: OutingDoneProps) {
  const { outing, fresh, back, day, thisWeek } = done
  const [celebrated, close] = useCelebrated()
  // Sans fête au premier affichage, il n'y en aura pas plus tard : une autre sortie aura franchi l'étape.
  const settled = fresh && !party && !celebrated
  useEffect(() => {
    if (settled) close()
  })
  return (
    <main className={`page summary-page ${theme}`}>
      <div className="summary-head">
        {fresh && <p className="label">Bravo !</p>}
        <h1 className="summary-title">{fresh ? words.saved : `${words.of} ${day}`}</h1>
        {outing.feeling && <p className="muted">{`Ressenti : ${outing.feeling}`}</p>}
      </div>
      <section className={`card run-stats${stats.length > 3 ? ' four' : ''}`} role="group" aria-label={words.yours}>
        {stats.map(([value, unit]) => (
          <span key={unit}><strong>{value}</strong><span className="muted small">{unit}</span></span>
        ))}
      </section>
      {children}
      <section className="card" aria-label="Ta semaine">
        <WeekLine week={week} when={thisWeek ? 'cette semaine' : 'cette semaine-là'} />
        {(thisWeek || week.won) && <p className={`small ${week.won ? 'gold-text' : 'muted'}`}>{week.text}</p>}
      </section>
      <button type="button" className="primary wide" onClick={() => navigate(back)}>{fresh ? 'Terminer' : 'Retour'}</button>
      <a className="button-link ghost" href={`#${form}?id=${outing.id}&retour=${encodeURIComponent(back)}`}>Modifier</a>
      {fresh && party && !celebrated && party(close)}
    </main>
  )
}

/** Les records que la sortie a battus, avec l'ancienne marque. */
export function BeatenRecords<K extends string>({ records, names, format }: { records: Beaten<K>[]; names: Record<K, string>; format: (kind: K, value: number) => string }) {
  if (records.length === 0) return null
  return (
    <ul className="records" aria-label="Records battus">
      {records.map(({ kind, value, previous }) => (
        <li key={kind}>
          <span>{names[kind]}</span>
          <strong>{format(kind, value)}</strong>
          <span>{`avant : ${format(kind, previous)}`}</span>
        </li>
      ))}
    </ul>
  )
}
