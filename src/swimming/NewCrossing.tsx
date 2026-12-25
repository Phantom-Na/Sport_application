import { NBSP } from '../lib/text'
import { formatKm } from '../running/format'
import { Celebration } from '../workout/Celebration'
import { plural } from '../workout/format'
import type { Stages } from '../workout/stages'
import { StraitIcon } from './Strait'
import { CROSSINGS } from './swims'

/** « Traversée réussie ! », par-dessus le bilan. `count` : les traversées finies par cette séance. */
export function NewCrossing({ stages, count, onClose }: { stages: Stages; count: number; onClose: () => void }) {
  const last = stages.reached - 1
  const next = CROSSINGS.at(stages.reached)
  const outings = stages.outings[last]
  return (
    <Celebration
      title={count > 1 ? `${count} traversées réussies !` : 'Traversée réussie !'}
      picture={<StraitIcon crossing={last} size={170} />}
      name={CROSSINGS[last].name}
      place={`${formatKm(CROSSINGS[last].meters)} · ${plural(stages.reached, 'traversée')} sur ${CROSSINGS.length}`}
      text={`Tu l’as nagée en ${outings > 1 ? plural(outings, 'séance') : 'une séance'}.`}
      next={next ? `Prochaine traversée${NBSP}: ${next.name}, ${formatKm(next.meters)}.` : 'C’est la plus longue de toutes. Bravo !'}
      row={CROSSINGS.slice(0, stages.reached).map(({ name }, i) => <StraitIcon key={name} crossing={i} size={34} />)}
      onClose={onClose}
    />
  )
}
