import type { Swim } from '../db/types'
import { NBSP } from '../lib/text'
import { formatDuration } from '../running/format'
import type { KmGain } from '../running/runs'
import { OutingTile } from '../running/OutingTile'
import { formatMeters } from '../workout/format'
import { SwimmerIcon } from '../workout/sportIcons'
import { formatPace100, swimHref } from './format'

/** Séance de natation dans la journée ; `from` est l'écran où revenir. */
export const SwimTile = ({ swim, gain, from }: { swim: Swim; gain: KmGain | undefined; from: string }) => (
  <OutingTile
    theme="swim-theme"
    icon={<SwimmerIcon size={24} />}
    title={`Natation · ${formatMeters(swim.meters)}`}
    facts={`${formatDuration(swim.seconds)} · ${formatPace100(swim)}`}
    gain={gain?.xp ? `+${gain.xp}${NBSP}XP` : undefined}
    href={swimHref(swim.id, from)}
  />
)
