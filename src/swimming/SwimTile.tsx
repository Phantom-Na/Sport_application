import type { Swim } from '../db/types'
import { formatDuration } from '../running/format'
import { OutingTile } from '../running/OutingTile'
import { formatMeters } from '../workout/format'
import { SwimmerIcon } from '../workout/sportIcons'
import { formatPace100, swimHref } from './format'

/** Séance de natation dans la journée ; `from` est l'écran où revenir. */
export const SwimTile = ({ swim, from }: { swim: Swim; from: string }) => (
  <OutingTile
    theme="swim-theme"
    icon={<SwimmerIcon size={24} />}
    title={`Natation · ${formatMeters(swim.meters)}`}
    facts={`${formatDuration(swim.seconds)} · ${formatPace100(swim)}`}
    href={swimHref(swim.id, from)}
  />
)
