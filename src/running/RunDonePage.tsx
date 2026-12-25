import { ROUTES } from '../app/router'
import type { Run } from '../db/types'
import { NBSP } from '../lib/text'
import { useCelebrated } from '../workout/Celebration'
import { NewRank } from '../workout/NewRank'
import { RECORD_XP, SESSION_XP, WEEK_XP, rankOf } from '../workout/progress'
import { RankCard } from '../workout/RankCard'
import { RECORD_NAMES, bonusLine, formatDuration, formatPace, formatRecord, kmNumber } from './format'
import { BeatenRecords, OutingDone, useOuting } from './OutingDone'
import { MIN_COUNTED_METERS, runProgress, weekBonus, type RunGain } from './runs'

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
  const [celebrated, close] = useCelebrated()
  const done = useOuting(params, ROUTES.running, ({ runs, runGoal }) => ({ outings: runs, goalKm: runGoal }))
  if (!done) return <main className="page run-theme" aria-busy="true" />
  const { outing: run, outings: runs, others, fresh, isToday, day, meters, goalKm } = done
  const { totalXp, rank, gains } = runProgress(runs)
  const gain = gains.get(run.id)!
  const before = rankOf(runProgress(others).totalXp)
  const earned = weekBonus(runs, run.date)
  return (
    <OutingDone
      done={done}
      theme="run-theme"
      form={ROUTES.runForm}
      words={{ saved: 'Course enregistrée', of: 'Course du', yours: 'Ta course' }}
      stats={[
        [kmNumber(run.meters), 'km'],
        [formatDuration(run.seconds), 'durée'],
        [formatPace(run).split(NBSP)[0], 'par km'],
      ]}
      week={{ won: earned, text: bonusLine(meters, goalKm, earned) }}
      party={fresh && rank > before && !celebrated && <NewRank sport="course" rank={rank} xp={totalXp} onClose={close} />}
    >
      <XpCard run={run} gain={gain} title={isToday ? 'Gagné aujourd’hui' : `Gagné le ${day}`} />
      <BeatenRecords records={gain.records} names={RECORD_NAMES} format={formatRecord} />
      <RankCard sport="course" xp={totalXp} />
    </OutingDone>
  )
}
