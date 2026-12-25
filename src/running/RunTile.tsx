import type { Run } from '../db/types'
import { NBSP } from '../lib/text'
import { RunnerIcon } from '../workout/sportIcons'
import { formatDuration, formatKm, formatPace, runHref } from './format'
import type { RunGain } from './runs'

/** Course dans la journée : elle rouvre son bilan ; `from` est l'écran où revenir. */
export function RunTile({ run, gain, from }: { run: Run; gain: RunGain | undefined; from: string }) {
  return (
    <a className="tile done-workout run-theme" href={runHref(run.id, from)}>
      <span className="run-head">
        <RunnerIcon size={24} />
        <span className="done-text">
          <strong>{`Course · ${formatKm(run.meters)}`}</strong>
          <span className="muted small">{`${formatDuration(run.seconds)} · ${formatPace(run)}`}</span>
        </span>
      </span>
      {!!gain?.xp && <span className="done-xp">{`+${gain.xp}${NBSP}XP`}</span>}
    </a>
  )
}
