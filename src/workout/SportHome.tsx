import type { ReactNode } from 'react'
import { PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { NBSP } from '../lib/text'
import { useNow } from '../lib/useNow'
import { toLocalDateKey } from '../lib/dates'
import { summitLine } from '../cycling/format'
import { PeakIcon } from '../cycling/Peak'
import { climbing, currentSummit } from '../cycling/rides'
import { duelTile } from '../duel/format'
import { daysPlayed, footballProgress } from '../football/football'
import { playedText, resultText } from '../football/format'
import { formatKm, formatPace, kmNumber } from '../running/format'
import { runProgress, runsInOrder, weekMeters } from '../running/runs'
import { formatPace100 } from '../swimming/format'
import { swimProgress } from '../swimming/swims'
import { nextSession } from './cycle'
import { fmt, formatMeters, plural } from './format'
import { computeProgress, weekSessions, type Climb } from './progress'
import { RANK_NAMES, RankIcon, type Sport } from './ranks'
import { BallIcon, BikeIcon, DumbbellIcon, PushUpIcon, RunnerIcon, SwimmerIcon } from './sportIcons'
import { useProgramData, type ProgramData } from './useProgramData'

interface SportCardProps {
  href: string
  name: string
  icon: ReactNode
  /** Où en est la montée : « Lune · 1 200 XP », « Canigou · 1 835 / 2 784 m », et son dessin. */
  level: string
  picture?: ReactNode
  /** « 2 » dans « 2 / 3 séances cette semaine », puis la suite. */
  done: string
  rest: string
  share: number
  detail: string
  className?: string
}

/** Un sport : son échelon ou son sommet, sa semaine et ce qui vient ; ou le défi et sa journée. */
function SportCard({ href, name, icon, level, picture, done, rest, share, detail, className = '' }: SportCardProps) {
  return (
    <a className={`sport-card ${className}`.trim()} href={`#${href}`}>
      <span className="sport-top">
        <span className="sport-icon">{icon}</span>
        <span className="hub-text">
          <strong>{name}</strong>
          <span>{` ${level}`}</span>
        </span>
        {picture}
        <span className="hub-chevron" aria-hidden="true">›</span>
      </span>
      <span className="sport-week">
        <b>{done}</b>
        {rest}
      </span>
      <span className="bar" aria-hidden="true">
        <span className="bar-fill" style={{ width: `${Math.min(100, Math.floor(share * 100))}%` }} />
      </span>
      <span className="sport-detail">{detail}</span>
    </a>
  )
}

const ofWeek = (goal: string) => ` / ${goal} cette semaine`

/** L'échelon d'un sport qui donne de l'XP. */
const rankOn = (sport: Sport, { rank, totalXp }: Climb) => ({
  level: `${RANK_NAMES[sport][rank]} · ${fmt(totalXp)}${NBSP}XP`,
  picture: <RankIcon sport={sport} rank={rank} size={34} />,
})

function strengthDetail({ sessions, workouts }: ProgramData): string {
  const running = workouts.find((w) => w.status === 'en-cours')
  if (running) return `Séance en cours${NBSP}: ${running.name}`
  const next = nextSession(sessions, workouts)
  return next ? `Prochaine séance${NBSP}: ${next.name}` : 'Crée ton programme'
}

function footballDetail({ football }: ProgramData): string {
  const last = runsInOrder(football).at(-1)
  if (!last) return 'Note ton premier match'
  return last.match ? `Dernier match${NBSP}: ${resultText(last.match)}` : `Dernier entraînement${NBSP}: ${playedText(last.minutes)}`
}

function Sports({ data, now }: { data: ProgramData; now: Date }) {
  const { workouts, goal, runs, runGoal, rides, rideGoal, swims, swimGoal, football, footballGoal } = data
  const sessions = weekSessions(workouts, now)
  const meters = weekMeters(runs, toLocalDateKey(now))
  const lastRun = runsInOrder(runs).at(-1)
  const ridden = weekMeters(rides, toLocalDateKey(now))
  const lastRide = runsInOrder(rides).at(-1)
  const climb = climbing(rides)
  const swum = weekMeters(swims, toLocalDateKey(now))
  const lastSwim = runsInOrder(swims).at(-1)
  const played = daysPlayed(football, toLocalDateKey(now))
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
          href={ROUTES.strength}
          name="Musculation"
          icon={<DumbbellIcon size={26} />}
          {...rankOn('musculation', computeProgress(workouts))}
          done={String(sessions)}
          rest={ofWeek(plural(goal, 'séance'))}
          share={sessions / goal}
          detail={strengthDetail(data)}
        />
        <SportCard
          className="run-theme"
          href={ROUTES.running}
          name="Course à pied"
          icon={<RunnerIcon size={26} />}
          {...rankOn('course', runProgress(runs))}
          done={kmNumber(meters)}
          rest={ofWeek(`${runGoal}${NBSP}km`)}
          share={meters / (runGoal * 1000)}
          detail={lastRun ? `Dernière course${NBSP}: ${formatKm(lastRun.meters)} à ${formatPace(lastRun)}` : 'Note ta première course'}
        />
        <SportCard
          className="bike-theme"
          href={ROUTES.riding}
          name="Vélo"
          icon={<BikeIcon size={28} />}
          level={summitLine(climb)}
          picture={<PeakIcon summit={currentSummit(climb)} size={38} />}
          done={kmNumber(ridden)}
          rest={ofWeek(`${rideGoal}${NBSP}km`)}
          share={ridden / (rideGoal * 1000)}
          detail={lastRide ? `Dernière sortie${NBSP}: ${formatKm(lastRide.meters)}${lastRide.climb ? ` et ${formatMeters(lastRide.climb)} grimpés` : ''}` : 'Note ta première sortie'}
        />
        <SportCard
          className="swim-theme"
          href={ROUTES.swimming}
          name="Natation"
          icon={<SwimmerIcon size={27} />}
          {...rankOn('natation', swimProgress(swims))}
          done={kmNumber(swum)}
          rest={ofWeek(`${swimGoal}${NBSP}km`)}
          share={swum / (swimGoal * 1000)}
          detail={lastSwim ? `Dernière séance${NBSP}: ${formatMeters(lastSwim.meters)} à ${formatPace100(lastSwim)}` : 'Note ta première séance'}
        />
        <SportCard
          className="foot-theme"
          href={ROUTES.football}
          name="Football"
          icon={<BallIcon size={27} />}
          {...rankOn('football', footballProgress(football))}
          done={String(played)}
          rest={ofWeek(plural(footballGoal, 'séance'))}
          share={played / footballGoal}
          detail={footballDetail(data)}
        />
        <SportCard className="duel-theme" href={ROUTES.duel} name="Défi" icon={<PushUpIcon size={27} />} {...duelTile(data.duel, toLocalDateKey(now))} />
      </div>
    </>
  )
}

/** Accueil de l'onglet Sport : un sport par tuile puis le défi, aucun ne s'ouvre d'office. */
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
