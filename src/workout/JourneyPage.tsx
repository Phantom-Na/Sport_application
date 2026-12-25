import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { fmt, shortDate } from './format'
import { Planet } from './Planet'
import { PLANETS, RANK_XP, computeProgress, type Climb } from './progress'
import { RankCard, XpBar, rankShare } from './RankCard'
import { useProgramData, type ProgramData } from './useProgramData'
import { runProgress } from '../running/runs'
import { NBSP } from '../lib/text'

const SIZES = [18, 20, 22, 24, 26, 30, 32, 36, 38, 40, 46, 52]

export type Sport = 'musculation' | 'course'
type Total = { value: number; one: string; many: string }

/** Ce que chaque sport compte : une séance finie, une course notée. */
const SPORTS: Record<Sport, { back: string; from: string; climb: (data: ProgramData) => Climb & { done: Total; records: number } }> = {
  musculation: {
    back: ROUTES.strength,
    from: ROUTES.rank,
    climb: ({ workouts }) => {
      const p = computeProgress(workouts)
      return { ...p, done: { value: p.sessions, one: 'séance', many: 'séances' } }
    },
  },
  course: {
    back: ROUTES.running,
    from: `${ROUTES.rank}?sport=course`,
    climb: ({ runs }) => ({ ...runProgress(runs), done: { value: runs.length, one: 'course', many: 'courses' } }),
  },
}

/** Échelon d'un sport : la planète actuelle, les totaux et le parcours des 12 planètes (maquette 5). */
export function JourneyPage({ sport }: { sport: Sport }) {
  const data = useProgramData()
  const { back, from, climb } = SPORTS[sport]
  return (
    <main className={sport === 'course' ? 'page run-theme' : 'page'} aria-busy={data ? undefined : true}>
      <BackLink to={back} />
      <PageHeader title="Échelon" from={from} />
      {data && <Journey {...climb(data)} />}
    </main>
  )
}

function Journey({ totalXp, rank, reachedAt, done, records }: Climb & { done: Total; records: number }) {
  const now = new Date()
  const last = PLANETS.length - 1
  return (
    <>
      <RankCard xp={totalXp} />
      <div className="card totals" role="group" aria-label="Totaux">
        <span><strong className="accent">{fmt(totalXp)}</strong><span className="muted small">XP au total</span></span>
        <span><strong>{done.value}</strong><span className="muted small">{done.value > 1 ? done.many : done.one}</span></span>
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
