import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { toLocalDateKey } from '../lib/dates'
import { NBSP } from '../lib/text'
import { useNow } from '../lib/useNow'
import { fmt } from '../workout/format'
import { RANK_NAMES, RankIcon } from '../workout/ranks'
import { useProgramData, type ProgramData } from '../workout/useProgramData'
import { BestList } from './BestList'
import { RECORD_NAMES, bonusLine, formatDuration, formatKm, formatPace, formatRecord, kmWeek, runHref } from './format'
import { OutingList, listWords } from './OutingList'
import { bestOf, lastWeeks, runProgress, weekBonus, weekMeters, type RunRecordKind } from './runs'
import { setRunGoal, stepRunGoal } from './runsRepo'
import { WeekBars } from './WeekBars'
import { WeekCard } from './WeekCard'

const RECORDS: RunRecordKind[] = ['5km', '10km', 'distance']

function Running({ data: { runs, runGoal }, today }: { data: ProgramData; today: string }) {
  const { totalXp, rank } = runProgress(runs)
  const best = bestOf(runs)
  const meters = weekMeters(runs, today)
  const earned = weekBonus(runs, today)
  return (
    <>
      <WeekCard week={kmWeek(meters, runGoal)} text={bonusLine(meters, runGoal, earned)} won={earned} step={stepRunGoal} onGoal={setRunGoal} />
      <a className="button-link primary" href={`#${ROUTES.runForm}`}>+ Noter une course</a>
      <a className="hub-card run-rank" href={`#${ROUTES.rank}?sport=course`}>
        <RankIcon sport="course" rank={rank} size={52} />
        <span className="hub-text">
          <strong>Échelon</strong>
          <span>{`${RANK_NAMES.course[rank]} · ${rank + 1} sur ${RANK_NAMES.course.length} · ${fmt(totalXp)}${NBSP}XP`}</span>
        </span>
        <span className="hub-chevron" aria-hidden="true">›</span>
      </a>
      {runs.length > 0 && (
        <>
          <h2>Kilomètres par semaine</h2>
          <section className="card">
            <WeekBars weeks={lastWeeks(runs, today)} goalKm={runGoal} />
          </section>
        </>
      )}
      <BestList
        bests={RECORDS.map((kind) => ({ name: RECORD_NAMES[kind], value: best[kind] === undefined ? undefined : formatRecord(kind, best[kind]) }))}
        note="Les temps sur 5 et 10 km viennent de ton allure moyenne."
      />
      <OutingList outings={runs} today={today} words={listWords('course')} title={(r) => formatKm(r.meters)} facts={(r) => `${formatDuration(r.seconds)} · ${formatPace(r)}`} href={(id) => runHref(id, ROUTES.running)} />
    </>
  )
}

/** Course à pied : la semaine, les records et toutes les courses. */
export function RunningPage() {
  const data = useProgramData()
  const today = toLocalDateKey(useNow())
  return (
    <main className="page run-theme" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.sport} />
      <PageHeader title="Course à pied" from={ROUTES.running} />
      {data && <Running data={data} today={today} />}
    </main>
  )
}
