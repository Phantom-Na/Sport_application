import type { ReactNode } from 'react'
import { PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { NBSP } from '../lib/text'
import { useNow } from '../lib/useNow'
import { toLocalDateKey } from '../lib/dates'
import { formatKm, formatPace, kmNumber } from '../running/format'
import { runProgress, runsInOrder, weekMeters } from '../running/runs'
import { nextSession } from './cycle'
import { fmt } from './format'
import { computeProgress, weekSessions, type Climb } from './progress'
import { RANK_NAMES, RankIcon, type Sport } from './ranks'
import { DumbbellIcon, RunnerIcon } from './sportIcons'
import { useProgramData, type ProgramData } from './useProgramData'

interface SportCardProps {
  sport: Sport
  href: string
  name: string
  icon: ReactNode
  climb: Climb
  /** « 2 » dans « 2 / 3 séances cette semaine ». */
  done: string
  goal: string
  share: number
  detail: string
  className?: string
}

/** Un sport : son échelon, sa semaine et ce qui vient. */
function SportCard({ sport, href, name, icon, climb, done, goal, share, detail, className = '' }: SportCardProps) {
  return (
    <a className={`sport-card ${className}`.trim()} href={`#${href}`}>
      <span className="sport-top">
        <span className="sport-icon">{icon}</span>
        <span className="hub-text">
          <strong>{name}</strong>
          <span>{` ${RANK_NAMES[sport][climb.rank]} · ${fmt(climb.totalXp)}${NBSP}XP`}</span>
        </span>
        <RankIcon sport={sport} rank={climb.rank} size={34} />
        <span className="hub-chevron" aria-hidden="true">›</span>
      </span>
      <span className="sport-week">
        <b>{done}</b>
        {` / ${goal} cette semaine`}
      </span>
      <span className="bar" aria-hidden="true">
        <span className="bar-fill" style={{ width: `${Math.min(100, Math.floor(share * 100))}%` }} />
      </span>
      <span className="sport-detail">{detail}</span>
    </a>
  )
}

function strengthDetail({ sessions, workouts }: ProgramData): string {
  const running = workouts.find((w) => w.status === 'en-cours')
  if (running) return `Séance en cours${NBSP}: ${running.name}`
  const next = nextSession(sessions, workouts)
  return next ? `Prochaine séance${NBSP}: ${next.name}` : 'Crée ton programme'
}

function Sports({ data, now }: { data: ProgramData; now: Date }) {
  const { workouts, goal, runs, runGoal } = data
  const sessions = weekSessions(workouts, now)
  const meters = weekMeters(runs, toLocalDateKey(now))
  const lastRun = runsInOrder(runs).at(-1)
  const running = workouts.find((w) => w.status === 'en-cours')
  return (
    <>
      {running && (
        <a className="button-link primary resume-link" href={`#${ROUTES.workout}`}>
          Reprendre la séance <span className="resume-name">{running.name}</span>
        </a>
      )}
      <div className="hub">
        <SportCard
          sport="musculation"
          href={ROUTES.strength}
          name="Musculation"
          icon={<DumbbellIcon size={26} />}
          climb={computeProgress(workouts)}
          done={String(sessions)}
          goal={`${goal}${NBSP}séance${goal > 1 ? 's' : ''}`}
          share={sessions / goal}
          detail={strengthDetail(data)}
        />
        <SportCard
          sport="course"
          className="run-theme"
          href={ROUTES.running}
          name="Course à pied"
          icon={<RunnerIcon size={26} />}
          climb={runProgress(runs)}
          done={kmNumber(meters)}
          goal={`${runGoal}${NBSP}km`}
          share={meters / (runGoal * 1000)}
          detail={lastRun ? `Dernière course${NBSP}: ${formatKm(lastRun.meters)} à ${formatPace(lastRun)}` : 'Note ta première course'}
        />
      </div>
    </>
  )
}

/** Accueil de l'onglet Sport : un sport par tuile, aucun ne s'ouvre d'office. */
export function SportHome() {
  const data = useProgramData()
  const now = useNow()
  return (
    <main className="page" aria-busy={data ? undefined : true}>
      <PageHeader title="Sport" from={ROUTES.sport} />
      {data && <Sports data={data} now={now} />}
    </main>
  )
}
