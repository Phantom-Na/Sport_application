import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { toLocalDateKey } from '../lib/dates'
import { useNow } from '../lib/useNow'
import { BestList } from '../running/BestList'
import { formatDuration, formatKm, goalLine, kmWeek } from '../running/format'
import { OutingList, listWords } from '../running/OutingList'
import { lastWeeks, weekMeters } from '../running/runs'
import { WeekBars } from '../running/WeekBars'
import { WeekCard } from '../running/WeekCard'
import { useProgramData, type ProgramData } from '../workout/useProgramData'
import { formatMeters } from '../workout/format'
import { RIDE_RECORD_NAMES, formatRideRecord, formatSpeed, rideHref, summitLine } from './format'
import { PeakIcon } from './Peak'
import { RIDE_RECORDS, climbing, currentSummit, rideRecords } from './rides'
import { setRideGoal, stepRideGoal } from './ridesRepo'

function Riding({ data: { rides, rideGoal }, today }: { data: ProgramData; today: string }) {
  const climb = climbing(rides)
  const { best } = rideRecords(rides)
  const meters = weekMeters(rides, today)
  return (
    <>
      <WeekCard week={kmWeek(meters, rideGoal)} text={goalLine(meters, rideGoal)} won={meters >= rideGoal * 1000} step={stepRideGoal} onGoal={setRideGoal} />
      <a className="button-link primary" href={`#${ROUTES.rideForm}`}>+ Noter une sortie</a>
      <a className="hub-card run-rank" href={`#${ROUTES.summits}`}>
        <PeakIcon summit={currentSummit(climb)} size={56} />
        <span className="hub-text">
          <strong>Sommets</strong>
          <span>{summitLine(climb)}</span>
        </span>
        <span className="hub-chevron" aria-hidden="true">›</span>
      </a>
      {rides.length > 0 && (
        <>
          <h2>Kilomètres par semaine</h2>
          <section className="card">
            <WeekBars weeks={lastWeeks(rides, today)} goalKm={rideGoal} />
          </section>
        </>
      )}
      <BestList
        bests={RIDE_RECORDS.map((kind) => ({ name: RIDE_RECORD_NAMES[kind], value: best[kind] === undefined ? undefined : formatRideRecord(kind, best[kind]) }))}
        note="La plus rapide : ta vitesse moyenne, à partir de 10 km."
      />
      <OutingList
        outings={rides}
        today={today}
        words={listWords('sortie')}
        title={(r) => formatKm(r.meters)}
        facts={(r) => [formatDuration(r.seconds), formatSpeed(r), ...(r.climb ? [formatMeters(r.climb)] : [])].join(' · ')}
        href={(id) => rideHref(id, ROUTES.riding)}
      />
    </>
  )
}

/** Vélo : la semaine, le sommet en cours, les records et toutes les sorties. */
export function RidingPage() {
  const data = useProgramData()
  const today = toLocalDateKey(useNow())
  return (
    <main className="page bike-theme" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.sport} />
      <PageHeader title="Vélo" from={ROUTES.riding} />
      {data && <Riding data={data} today={today} />}
    </main>
  )
}
