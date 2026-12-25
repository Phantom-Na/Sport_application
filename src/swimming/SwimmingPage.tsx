import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { toLocalDateKey } from '../lib/dates'
import { useNow } from '../lib/useNow'
import { BestList } from '../running/BestList'
import { formatDuration, kmWeek } from '../running/format'
import { OutingList, listWords } from '../running/OutingList'
import { lastWeeks, weekMeters } from '../running/runs'
import { WeekBars } from '../running/WeekBars'
import { WeekCard } from '../running/WeekCard'
import { formatMeters } from '../workout/format'
import { RankLink } from '../workout/RankLink'
import { useProgramData, type ProgramData } from '../workout/useProgramData'
import { SWIM_RECORD_NAMES, formatPace100, formatSwimRecord, swimBonusLine, swimHref } from './format'
import { MIN_TIMED_METERS, SWIM_RECORDS, bestSwims, swimProgress, swimWeekBonus } from './swims'
import { setSwimGoal, stepSwimGoal } from './swimsRepo'

function Swimming({ data: { swims, swimGoal }, today }: { data: ProgramData; today: string }) {
  const best = bestSwims(swims)
  const meters = weekMeters(swims, today)
  const earned = swimWeekBonus(swims, today)
  return (
    <>
      <WeekCard week={kmWeek(meters, swimGoal)} text={swimBonusLine(meters, swimGoal, earned)} won={earned} step={stepSwimGoal} onGoal={setSwimGoal} />
      <a className="button-link primary" href={`#${ROUTES.swimForm}`}>+ Noter une séance</a>
      <RankLink sport="natation" climb={swimProgress(swims)} />
      {swims.length > 0 && (
        <>
          <h2>Kilomètres par semaine</h2>
          <section className="card">
            <WeekBars weeks={lastWeeks(swims, today)} goalKm={swimGoal} />
          </section>
        </>
      )}
      <BestList
        bests={SWIM_RECORDS.map((kind) => ({ name: SWIM_RECORD_NAMES[kind], value: best[kind] === undefined ? undefined : formatSwimRecord(kind, best[kind]) }))}
        note={`La plus rapide : ton allure moyenne, à partir de ${formatMeters(MIN_TIMED_METERS)}.`}
      />
      <OutingList
        outings={swims}
        today={today}
        words={listWords('séance')}
        title={(s) => formatMeters(s.meters)}
        note={(s) => [s.openWater && 'mer ou lac', s.feeling].filter(Boolean).join(' · ')}
        facts={(s) => `${formatDuration(s.seconds)} · ${formatPace100(s)}`}
        href={(id) => swimHref(id, ROUTES.swimming)}
      />
    </>
  )
}

/** Natation : la semaine, l'échelon, les records et toutes les séances. */
export function SwimmingPage() {
  const data = useProgramData()
  const today = toLocalDateKey(useNow())
  return (
    <main className="page swim-theme" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.sport} />
      <PageHeader title="Natation" from={ROUTES.swimming} />
      {data && <Swimming data={data} today={today} />}
    </main>
  )
}
