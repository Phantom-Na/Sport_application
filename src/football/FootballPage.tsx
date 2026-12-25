import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { toLocalDateKey } from '../lib/dates'
import { NBSP } from '../lib/text'
import { useNow } from '../lib/useNow'
import { OutingList } from '../running/OutingList'
import { WeekCard } from '../running/WeekCard'
import { RANK_NAMES, RankIcon } from '../workout/ranks'
import { useProgramData, type ProgramData } from '../workout/useProgramData'
import { daysPlayed, footballProgress, seasonStats, weekBonusWon } from './football'
import { setFootballGoal, stepFootballGoal } from './footballRepo'
import { footballFacts, footballHref, footballTitle, footballWeek, footballWeekText, nextRankText } from './format'

const WORDS = { title: 'Tes matchs et entraînements', none: 'Aucun match ni entraînement pour l’instant.', all: 'Voir tous les matchs et entraînements' }

function Season({ name, matches, wins, goals, assists }: ReturnType<typeof seasonStats>) {
  const figures: [number, string][] = [[matches, 'match'], [wins, 'victoire'], [goals, 'but'], [assists, 'passe']]
  return (
    <>
      <h2>{`Ta saison ${name}`}</h2>
      <section className="card run-stats four" role="group" aria-label="Ta saison">
        {figures.map(([value, word]) => (
          <span key={word}><strong>{value}</strong><span className="muted small">{value > 1 ? `${word}s` : word}</span></span>
        ))}
      </section>
    </>
  )
}

function FootballHome({ data: { football, footballGoal }, today }: { data: ProgramData; today: string }) {
  const { totalXp, rank, gains } = footballProgress(football)
  const days = daysPlayed(football, today)
  const won = weekBonusWon(football, today)
  return (
    <>
      <WeekCard week={footballWeek(days, footballGoal)} text={footballWeekText(days, footballGoal, won)} won={won} step={stepFootballGoal} onGoal={setFootballGoal} />
      <a className="button-link primary" href={`#${ROUTES.footballForm}`}>+ Noter un match ou un entraînement</a>
      <a className="hub-card run-rank" href={`#${ROUTES.rank}?sport=football`}>
        <RankIcon sport="football" rank={rank} size={56} />
        <span className="hub-text">
          <strong>{RANK_NAMES.football[rank]}</strong>
          <span>{nextRankText(totalXp)}</span>
        </span>
        <span className="hub-chevron" aria-hidden="true">›</span>
      </a>
      <Season {...seasonStats(football, today)} />
      <OutingList
        outings={football}
        today={today}
        words={WORDS}
        title={footballTitle}
        facts={(f) => {
          const xp = gains.get(f.id)!.xp
          return f.match || !xp ? footballFacts(f) : `${footballFacts(f)} · +${xp}${NBSP}XP`
        }}
        href={(id) => footballHref(id, ROUTES.football)}
      />
    </>
  )
}

/** Football : la semaine, l'échelon, la saison et toutes les séances. */
export function FootballPage() {
  const data = useProgramData()
  const today = toLocalDateKey(useNow())
  return (
    <main className="page foot-theme" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.sport} />
      <PageHeader title="Football" from={ROUTES.football} />
      {data && <FootballHome data={data} today={today} />}
    </main>
  )
}
