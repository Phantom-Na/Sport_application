import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { fmt, shortDate } from './format'
import { computeProgress, type Climb } from './progress'
import { JourneyList, Totals } from './JourneyList'
import { RankCard, rankShare } from './RankCard'
import { RANK_NAMES, RankIcon, levelsOf, type Sport } from './ranks'
import { useProgramData, type ProgramData } from './useProgramData'
import { footballProgress } from '../football/football'
import { runProgress } from '../running/runs'
import { swimProgress } from '../swimming/swims'
import { NBSP } from '../lib/text'

/** Les planètes grandissent d'un échelon à l'autre ; les animaux et les écussons ont tous la même taille. */
const SIZES = [18, 20, 22, 24, 26, 30, 32, 36, 38, 40, 46, 52]
const SAME_SIZE = 46

type Total = { value: number; one: string; many: string }
const records = (value: number): Total => ({ value, one: 'record', many: 'records' })

/** Ce que chaque sport compte : une séance finie ou notée, une course, un match. */
const SPORTS: Record<Sport, { theme?: string; back: string; from: string; climb: (data: ProgramData) => Climb & { totals: Total[] } }> = {
  musculation: {
    back: ROUTES.strength,
    from: ROUTES.rank,
    climb: ({ workouts }) => {
      const p = computeProgress(workouts)
      return { ...p, totals: [{ value: p.sessions, one: 'séance', many: 'séances' }, records(p.records)] }
    },
  },
  course: {
    theme: 'run-theme',
    back: ROUTES.running,
    from: `${ROUTES.rank}?sport=course`,
    climb: ({ runs }) => {
      const p = runProgress(runs)
      return { ...p, totals: [{ value: runs.length, one: 'course', many: 'courses' }, records(p.records)] }
    },
  },
  natation: {
    theme: 'swim-theme',
    back: ROUTES.swimming,
    from: `${ROUTES.rank}?sport=natation`,
    climb: ({ swims }) => {
      const p = swimProgress(swims)
      return { ...p, totals: [{ value: swims.length, one: 'séance', many: 'séances' }, records(p.records)] }
    },
  },
  football: {
    theme: 'foot-theme',
    back: ROUTES.football,
    from: `${ROUTES.rank}?sport=football`,
    climb: ({ football }) => {
      const p = footballProgress(football)
      return { ...p, totals: [{ value: p.matches, one: 'match', many: 'matchs' }, { value: p.trainings, one: 'entraînement', many: 'entraînements' }] }
    },
  },
}

/** Échelon d'un sport : l'échelon actuel, les totaux et le parcours de tous les échelons (maquette 5). */
export function JourneyPage({ sport }: { sport: Sport }) {
  const data = useProgramData()
  const { theme, back, from, climb } = SPORTS[sport]
  return (
    <main className={theme ? `page ${theme}` : 'page'} aria-busy={data ? undefined : true}>
      <BackLink to={back} />
      <PageHeader title="Échelon" from={from} />
      {data && <Journey sport={sport} {...climb(data)} />}
    </main>
  )
}

function Journey({ sport, totalXp, rank, reachedAt, totals }: Climb & { sport: Sport; totals: Total[] }) {
  const now = new Date()
  const levels = levelsOf(sport)
  const last = levels.length - 1
  const text = (i: number) => {
    if (i > rank) return `À ${fmt(levels[i])}${NBSP}XP`
    if (i === rank) return `${fmt(totalXp)}${NBSP}XP · ${i === last ? 'Échelon maximal atteint' : `prochain à ${fmt(levels[i + 1])}${NBSP}XP`}`
    const at = reachedAt[i]
    return at ? `Atteint le ${shortDate(at, now)}` : 'Au départ'
  }
  return (
    <>
      <RankCard sport={sport} xp={totalXp} />
      <Totals items={[[fmt(totalXp), 'XP au total'], ...totals.map(({ value, one, many }): [number, string] => [value, value > 1 ? many : one])]} />
      <JourneyList
        steps={RANK_NAMES[sport].map((name, i) => ({
          name,
          text: text(i),
          icon: <RankIcon sport={sport} rank={i} size={sport === 'musculation' ? SIZES[i] : SAME_SIZE} dim={i > rank} />,
        }))}
        current={rank}
        share={rankShare(totalXp, sport)}
        reached="atteint"
      />
    </>
  )
}
