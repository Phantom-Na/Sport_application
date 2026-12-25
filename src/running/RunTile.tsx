import type { Run } from '../db/types'
import { NBSP } from '../lib/text'
import { RunnerIcon } from '../workout/sportIcons'
import { formatDuration, formatKm, formatPace, runHref } from './format'
import { OutingTile } from './OutingTile'
import type { RunGain } from './runs'

/** Course dans la journée ; `from` est l'écran où revenir. */
export const RunTile = ({ run, gain, from }: { run: Run; gain: RunGain | undefined; from: string }) => (
  <OutingTile
    theme="run-theme"
    icon={<RunnerIcon size={24} />}
    title={`Course · ${formatKm(run.meters)}`}
    facts={`${formatDuration(run.seconds)} · ${formatPace(run)}`}
    gain={gain?.xp ? `+${gain.xp}${NBSP}XP` : undefined}
    href={runHref(run.id, from)}
  />
)
