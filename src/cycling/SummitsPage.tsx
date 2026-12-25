import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import type { Ride } from '../db/types'
import { NBSP } from '../lib/text'
import { fmt, shortDate } from '../workout/format'
import { JourneyList, Totals } from '../workout/JourneyList'
import { useProgramData } from '../workout/useProgramData'
import { formatClimb } from './format'
import { ClimbCard, PeakIcon } from './Peak'
import { SUMMITS, climbing } from './rides'

/** Sommets : la montée en cours, les totaux et les 12 sommets. */
export function SummitsPage() {
  const data = useProgramData()
  return (
    <main className="page bike-theme" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.riding} />
      <PageHeader title="Sommets" from={ROUTES.summits} />
      {data && <Summits rides={data.rides} />}
    </main>
  )
}

function Summits({ rides }: { rides: Ride[] }) {
  const now = new Date()
  const climb = climbing(rides)
  const { total, reached, here, reachedOn } = climb
  const text = (i: number, height: string) => {
    if (i === reached) return `${fmt(here)}${NBSP}/${NBSP}${height}`
    return i > reached ? height : `${height} · gravi le ${shortDate(`${reachedOn[i]}T12:00:00`, now)}`
  }
  return (
    <>
      <ClimbCard climb={climb} />
      <Totals items={[[formatClimb(total), 'grimpés'], [rides.length, rides.length > 1 ? 'sorties' : 'sortie'], [reached, reached > 1 ? 'sommets' : 'sommet']]} />
      <JourneyList
        steps={SUMMITS.map(({ name, height }, i) => ({ name, text: text(i, formatClimb(height)), icon: <PeakIcon summit={i} size={50} dim={i > reached} /> }))}
        current={reached}
        share={here / (SUMMITS.at(reached)?.height ?? 1)}
        reached="gravi"
      />
    </>
  )
}
