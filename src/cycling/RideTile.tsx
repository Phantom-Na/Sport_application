import type { Ride } from '../db/types'
import { formatDuration, formatKm } from '../running/format'
import { BikeIcon } from '../workout/sportIcons'
import { formatClimb, formatSpeed, rideHref } from './format'

/** Sortie à vélo dans la journée : elle rouvre son bilan ; `from` est l'écran où revenir. */
export function RideTile({ ride, from }: { ride: Ride; from: string }) {
  return (
    <a className="tile done-workout bike-theme" href={rideHref(ride.id, from)}>
      <span className="run-head">
        <BikeIcon size={24} />
        <span className="done-text">
          <strong>{`Vélo · ${formatKm(ride.meters)}`}</strong>
          <span className="muted small">{`${formatDuration(ride.seconds)} · ${formatSpeed(ride)}`}</span>
        </span>
      </span>
      {!!ride.climb && <span className="done-xp">{`+${formatClimb(ride.climb)}`}</span>}
    </a>
  )
}
