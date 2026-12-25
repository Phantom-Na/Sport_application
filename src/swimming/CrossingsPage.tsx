import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import type { Swim } from '../db/types'
import { NBSP } from '../lib/text'
import { formatKm } from '../running/format'
import { shortDate } from '../workout/format'
import { JourneyList, Totals } from '../workout/JourneyList'
import { useProgramData } from '../workout/useProgramData'
import { progressOf } from './format'
import { CrossingCard, StraitIcon } from './Strait'
import { CROSSINGS, crossing } from './swims'

/** Traversées : celle en cours, les totaux et les 12. */
export function CrossingsPage() {
  const data = useProgramData()
  return (
    <main className="page swim-theme" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.swimming} />
      <PageHeader title="Traversées" from={ROUTES.crossings} />
      {data && <Crossings swims={data.swims} />}
    </main>
  )
}

function Crossings({ swims }: { swims: Swim[] }) {
  const now = new Date()
  const stages = crossing(swims)
  const { total, reached, reachedOn } = stages
  const { share, doneNumber } = progressOf(stages)
  const text = (i: number, length: string) => {
    if (i === reached) return `${doneNumber}${NBSP}/${NBSP}${length}`
    return i > reached ? `${length} · ${CROSSINGS[i].where}` : `${length} · faite le ${shortDate(`${reachedOn[i]}T12:00:00`, now)}`
  }
  return (
    <>
      <CrossingCard stages={stages} />
      <Totals items={[[formatKm(total), 'nagés'], [swims.length, swims.length > 1 ? 'séances' : 'séance'], [reached, reached > 1 ? 'traversées' : 'traversée']]} />
      <JourneyList
        steps={CROSSINGS.map(({ name, meters }, i) => ({ name, text: text(i, formatKm(meters)), icon: <StraitIcon crossing={i} size={50} dim={i > reached} /> }))}
        current={reached}
        share={share}
        reached="faite"
      />
    </>
  )
}
