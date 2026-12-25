import { useState } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { toLocalDateKey } from '../lib/dates'
import { NBSP } from '../lib/text'
import { fmt } from '../workout/format'
import { Planet } from '../workout/Planet'
import { PLANETS } from '../workout/progress'
import { useProgramData, type ProgramData } from '../workout/useProgramData'
import { RECORD_NAMES, bonusLine, formatDuration, formatKm, formatPace, formatRecord, runDay } from './format'
import { bestOf, lastWeeks, runProgress, runsInOrder, weekBonus, weekMeters, type RunRecordKind } from './runs'
import { setRunGoal, stepRunGoal } from './runsRepo'
import { WeekBars } from './WeekBars'
import { WeekLine } from './WeekLine'

/** Courses montrées d'emblée ; les plus anciennes attendent « Voir toutes les courses ». */
const FIRST_RUNS = 10
const RECORDS: RunRecordKind[] = ['5km', '10km', 'distance']

export const runHref = (id: string, from: string) => `#${ROUTES.runDone}?id=${id}&retour=${encodeURIComponent(from)}`

function WeekCard({ data, today }: { data: ProgramData; today: string }) {
  const { runs, runGoal } = data
  const meters = weekMeters(runs, today)
  const earned = weekBonus(runs, today)
  const step = (dir: -1 | 1) => ({ disabled: stepRunGoal(runGoal, dir) === runGoal, onClick: () => setRunGoal(stepRunGoal(runGoal, dir)) })
  return (
    <section className="card" aria-label="Ta semaine">
      <WeekLine meters={meters} goalKm={runGoal} when="cette semaine" />
      <p className={`small ${earned ? 'gold-text' : 'muted'}`}>{bonusLine(meters, runGoal, earned)}</p>
      <div className="goal-row">
        <span className="small">{`Objectif : ${runGoal}${NBSP}km par semaine`}</span>
        <span className="mini-stepper">
          <button type="button" aria-label="Baisser l’objectif" {...step(-1)}>−</button>
          <button type="button" aria-label="Augmenter l’objectif" {...step(1)}>+</button>
        </span>
      </div>
    </section>
  )
}

function RunList({ data, today }: { data: ProgramData; today: string }) {
  const [all, setAll] = useState(false)
  const runs = runsInOrder(data.runs).reverse()
  if (runs.length === 0) return <p className="muted">Aucune course pour l’instant.</p>
  return (
    <>
      <ul className="run-list" aria-labelledby="runs-title">
        {(all ? runs : runs.slice(0, FIRST_RUNS)).map((r) => (
          <li key={r.id}>
            <a className="tile" href={runHref(r.id, ROUTES.running)}>
              <span>
                <strong>{runDay(r.date, today)}</strong>
                {r.feeling && <span className="muted small">{r.feeling}</span>}
              </span>
              <span>
                <b>{formatKm(r.meters)}</b>
                <span className="muted small">{`${formatDuration(r.seconds)} · ${formatPace(r)}`}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      {!all && runs.length > FIRST_RUNS && (
        <button type="button" className="wide" onClick={() => setAll(true)}>{`Voir toutes les courses (${runs.length})`}</button>
      )}
    </>
  )
}

function Running({ data }: { data: ProgramData }) {
  const today = toLocalDateKey(new Date())
  const { totalXp, rank } = runProgress(data.runs)
  const best = bestOf(data.runs)
  return (
    <>
      <WeekCard data={data} today={today} />
      <a className="button-link primary" href={`#${ROUTES.runForm}`}>+ Noter une course</a>
      <a className="hub-card run-rank" href={`#${ROUTES.rank}?sport=course`}>
        <Planet name={PLANETS[rank]} size={52} />
        <span className="hub-text">
          <strong>Échelon</strong>
          <span>{`${PLANETS[rank]} · ${rank + 1} sur ${PLANETS.length} · ${fmt(totalXp)}${NBSP}XP`}</span>
        </span>
        <span className="hub-chevron" aria-hidden="true">›</span>
      </a>
      {data.runs.length > 0 && (
        <>
          <h2>Kilomètres par semaine</h2>
          <section className="card">
            <WeekBars weeks={lastWeeks(data.runs, today)} goalKm={data.runGoal} />
          </section>
        </>
      )}
      <h2 id="records-title">Tes records</h2>
      <ul className="records run-records" aria-labelledby="records-title">
        {RECORDS.map((kind) => {
          const value = best[kind]
          return (
            <li key={kind}>
              <span>{RECORD_NAMES[kind]}</span>
              <strong>{value === undefined ? '—' : formatRecord(kind, value)}</strong>
            </li>
          )
        })}
      </ul>
      <p className="muted small">Les temps sur 5 et 10 km viennent de ton allure moyenne.</p>
      <h2 id="runs-title">Tes courses</h2>
      <RunList data={data} today={today} />
    </>
  )
}

/** Course à pied : la semaine, les records et toutes les courses. */
export function RunningPage() {
  const data = useProgramData()
  return (
    <main className="page run-theme" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.sport} />
      <PageHeader title="Course à pied" from={ROUTES.running} />
      {data && <Running data={data} />}
    </main>
  )
}
