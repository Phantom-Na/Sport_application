import { BackLink, PageHeader } from '../app/nav'
import type { Run, Workout } from '../db/types'
import { ROUTES } from '../app/router'
import { fmt, shortDate } from './format'
import { Planet } from './Planet'
import { PLANETS, RANK_XP, computeProgress } from './progress'
import { RankCard, XpBar, rankShare } from './RankCard'
import { useProgramData } from './useProgramData'
import { NBSP } from '../lib/text'

const SIZES = [18, 20, 22, 24, 26, 30, 32, 36, 38, 40, 46, 52]

/** Sous-onglet Échelon : l'échelon actuel, les totaux et le parcours des 12 planètes (maquette 5). */
export function JourneyPage() {
  const data = useProgramData()
  return (
    <main className="page" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.programme} />
      <PageHeader title="Échelon" from={ROUTES.rank} />
      {data && <Journey workouts={data.workouts} runs={data.runs} />}
    </main>
  )
}

function Journey({ workouts, runs }: { workouts: Workout[]; runs: Run[] }) {
  const { totalXp, rank, reachedAt, sessions, records } = computeProgress(workouts, runs)
  const now = new Date()
  const last = PLANETS.length - 1
  return (
    <>
      <RankCard xp={totalXp} />
      <div className="card totals" role="group" aria-label="Totaux">
        <span><strong className="accent">{fmt(totalXp)}</strong><span className="muted small">XP au total</span></span>
        <span><strong>{sessions}</strong><span className="muted small">{sessions > 1 ? 'séances' : 'séance'}</span></span>
        {runs.length > 0 && <span><strong>{runs.length}</strong><span className="muted small">{runs.length > 1 ? 'courses' : 'course'}</span></span>}
        <span><strong>{records}</strong><span className="muted small">{records > 1 ? 'records' : 'record'}</span></span>
      </div>
      <ol className="card journey">
        {PLANETS.map((name, i) => {
          const state = i < rank ? 'past' : i === rank ? 'current' : 'future'
          const at = reachedAt[i]
          return (
            <li key={name} className={state} aria-label={`${i + 1} ${name}`}>
              <span className="journey-planet"><Planet name={name} size={SIZES[i]} dim={state === 'future'} /></span>
              <span className="journey-text">
                <span><span className="muted small">{i + 1}</span> <strong>{name}</strong></span>
                {state === 'current' ? (
                  <>
                    <XpBar share={rankShare(totalXp)} />
                    <span className="accent small">{i === last ? `${fmt(totalXp)}${NBSP}XP · Échelon maximal atteint` : `${fmt(totalXp)}${NBSP}XP · prochain à ${fmt(RANK_XP[i + 1])}${NBSP}XP`}</span>
                  </>
                ) : (
                  <span className="muted small">{state === 'future' ? `À ${fmt(RANK_XP[i])}${NBSP}XP` : at ? `Atteint le ${shortDate(at, now)}` : 'Au départ'}</span>
                )}
              </span>
              {state === 'past' && <span className="check" aria-label="atteint">✓</span>}
              {state === 'current' && <span className="pill">Toi</span>}
            </li>
          )
        })}
      </ol>
    </>
  )
}
