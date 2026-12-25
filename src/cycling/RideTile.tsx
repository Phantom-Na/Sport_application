import type { Ride } from '../db/types'
import { formatDuration, formatKm } from '../running/format'
import { OutingTile } from '../running/OutingTile'
import { BikeIcon } from '../workout/sportIcons'
import { formatMeters } from '../workout/format'
import { formatSpeed, rideHref } from './format'

/** Sortie à vélo dans la journée ; `from` est l'écran où revenir. */
export const RideTile = ({ ride, from }: { ride: Ride; from: string }) => (
  <OutingTile
    theme="bike-theme"
    icon={<BikeIcon size={24} />}
    title={`Vélo · ${formatKm(ride.meters)}`}
    facts={`${formatDuration(ride.seconds)} · ${formatSpeed(ride)}`}
    gain={ride.climb ? `+${formatMeters(ride.climb)}` : undefined}
    href={rideHref(ride.id, from)}
  />
)
