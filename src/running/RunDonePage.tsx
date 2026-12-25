import { useEffect } from 'react'
import { safeReturn } from '../app/nav'
import { ROUTES, navigate, replaceWith } from '../app/router'
import type { Run } from '../db/types'
import { toLocalDateKey, weekStartKey } from '../lib/dates'
import { NBSP } from '../lib/text'
import { useNow } from '../lib/useNow'
import { useCelebrated } from '../workout/Celebration'
import { longDate } from '../workout/format'
import { NewRank } from '../workout/NewRank'
import { RECORD_XP, SESSION_XP, WEEK_XP, rankOf } from '../workout/progress'
import { RankCard } from '../workout/RankCard'
import { useProgramData } from '../workout/useProgramData'
import { RECORD_NAMES, bonusLine, formatDuration, formatPace, formatRecord, kmNumber } from './format'
import { MIN_COUNTED_METERS, runProgress, weekBonus, weekMeters, type RunGain } from './runs'
import { WeekLine } from './WeekLine'

/** Pourquoi une course ne rapporte pas les 100 XP. */
const notCounted = (run: Run) =>
  run.meters < MIN_COUNTED_METERS
    ? 'Les 100 XP viennent à partir de 1 km : celle-ci compte pour tes kilomètres.'
    : 'Une course est déjà comptée ce jour-là : celle-ci compte pour tes kilomètres et tes records, mais pas pour les 100 XP.'

function XpCard({ run, gain, title }: { run: Run; gain: RunGain; title: string }) {
  const lines: [string, number][] = [
    ...(gain.counted ? [['Course terminée', SESSION_XP] as [string, number]] : []),
    ...(gain.records.length > 0 ? [[gain.records.length > 1 ? `${gain.records.length} records battus` : '1 record battu', RECORD_XP * gain.records.length] as [string, number]] : []),
    ...(gain.weekBonus ? [[`Objectif de la semaine${NBSP}: ${run.weeklyGoalKm}${NBSP}km`, WEEK_XP] as [string, number]] : []),
  ]
  return (
    <section className="card xp-card" aria-label="Expérience gagnée">
      <div className="xp-head">
        <span>{title}</span>
        <strong className="xp-total">{`+${gain.xp}${NBSP}XP`}</strong>
      </div>
      {!gain.counted && (
        <div className="xp-line">
          <span className="muted">{notCounted(run)}</span>
        </div>
      )}
      {lines.map(([text, xp]) => (
        <div className="xp-line" key={text}>
          <span>{text}</span>
          <b>{`+${xp}`}</b>
        </div>
      ))}
    </section>
  )
}

/** Bilan d'une course. `nouveau` : elle vient d'être notée, avec la fête d'un nouvel échelon. */
export function RunDonePage({ params }: { params: URLSearchParams }) {
  const data = useProgramData()
  const now = useNow()
  const [celebrated, close] = useCelebrated()
  const id = params.get('id')
  const fresh = params.has('nouveau')
  const back = safeReturn(params.get('retour'), ROUTES.running)
  const run = data?.runs.find((r) => r.id === id)
  // Le retour en arrière après une suppression repasse par ici : il n'y a plus rien à montrer.
  const gone = !!data && !run
  useEffect(() => {
    if (gone) replaceWith(back)
  }, [gone, back])
  if (!data || !run) return <main className="page run-theme" aria-busy="true" />

  const { totalXp, rank, gains } = runProgress(data.runs)
  const gain = gains.get(run.id)!
  const before = rankOf(runProgress(data.runs.filter((r) => r !== run)).totalXp)
  const today = toLocalDateKey(now)
  const day = longDate(`${run.date}T12:00:00`, now)
  const thisWeek = weekStartKey(run.date) === weekStartKey(today)
  const meters = weekMeters(data.runs, run.date)
  const goal = thisWeek ? data.runGoal : run.weeklyGoalKm
  const earned = weekBonus(data.runs, run.date)

  return (
    <main className="page summary-page run-theme">
      <div className="summary-head">
        {fresh && <p className="label">Bravo !</p>}
        <h1 className="summary-title">{fresh ? 'Course enregistrée' : `Course du ${day}`}</h1>
        {run.feeling && <p className="muted">{`Ressenti : ${run.feeling}`}</p>}
      </div>
      <section className="card run-stats" role="group" aria-label="Ta course">
        <span><strong>{kmNumber(run.meters)}</strong><span className="muted small">km</span></span>
        <span><strong>{formatDuration(run.seconds)}</strong><span className="muted small">durée</span></span>
        <span><strong>{formatPace(run).split(NBSP)[0]}</strong><span className="muted small">par km</span></span>
      </section>
      <XpCard run={run} gain={gain} title={run.date === today ? 'Gagné aujourd’hui' : `Gagné le ${day}`} />
      {gain.records.length > 0 && (
        <ul className="records" aria-label="Records battus">
          {gain.records.map(({ kind, value, previous }) => (
            <li key={kind}>
              <span>{RECORD_NAMES[kind]}</span>
              <strong>{formatRecord(kind, value)}</strong>
              <span>{`avant : ${formatRecord(kind, previous)}`}</span>
            </li>
          ))}
        </ul>
      )}
      <RankCard sport="course" xp={totalXp} />
      <section className="card" aria-label="Ta semaine">
        <WeekLine meters={meters} goalKm={goal} when={thisWeek ? 'cette semaine' : 'cette semaine-là'} />
        {(thisWeek || earned) && <p className={`small ${earned ? 'gold-text' : 'muted'}`}>{bonusLine(meters, goal, earned)}</p>}
      </section>
      <button type="button" className="primary wide" onClick={() => navigate(back)}>{fresh ? 'Terminer' : 'Retour'}</button>
      <a className="button-link ghost" href={`#${ROUTES.runForm}?id=${run.id}&retour=${encodeURIComponent(back)}`}>Modifier</a>
      {fresh && rank > before && !celebrated && <NewRank sport="course" rank={rank} xp={totalXp} onClose={close} />}
    </main>
  )
}
