import { NBSP } from '../lib/text'
import { Celebration } from '../workout/Celebration'
import { plural } from '../workout/format'
import type { Stages } from '../workout/stages'
import { formatClimb } from './format'
import { PeakIcon } from './Peak'
import { SUMMITS } from './rides'

/** « Sommet atteint ! », par-dessus le bilan. `count` : les sommets franchis par cette sortie. */
export function NewSummit({ climb, count, onClose }: { climb: Stages; count: number; onClose: () => void }) {
  const last = climb.reached - 1
  const next = SUMMITS.at(climb.reached)
  const outings = climb.outings[last]
  return (
    <Celebration
      title={count > 1 ? `${count} sommets atteints !` : 'Sommet atteint !'}
      picture={<PeakIcon summit={last} size={170} />}
      name={SUMMITS[last].name}
      place={`${formatClimb(SUMMITS[last].height)} · ${plural(climb.reached, 'sommet')} sur ${SUMMITS.length}`}
      text={`Tu l’as gravi en ${outings > 1 ? plural(outings, 'sortie') : 'une sortie'}.`}
      next={next ? `Prochain sommet${NBSP}: ${next.name}, ${formatClimb(next.height)}.` : 'C’est le plus haut de tous. Bravo !'}
      row={SUMMITS.slice(0, climb.reached).map(({ name }, i) => <PeakIcon key={name} summit={i} size={34} />)}
      onClose={onClose}
    />
  )
}
