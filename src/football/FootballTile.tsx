import type { Football } from '../db/types'
import { NBSP } from '../lib/text'
import { OutingTile } from '../running/OutingTile'
import { BallIcon } from '../workout/sportIcons'
import type { FootballGain } from './football'
import { footballHref, footballNote, playedText } from './format'

/** Match ou entraînement dans la journée ; `from` est l'écran où revenir. */
export const FootballTile = ({ football, gain, from }: { football: Football; gain: FootballGain | undefined; from: string }) => (
  <OutingTile
    theme="foot-theme"
    icon={<BallIcon size={24} />}
    title={`Football · ${playedText(football.minutes)}`}
    facts={footballNote(football)}
    gain={gain?.xp ? `+${gain.xp}${NBSP}XP` : undefined}
    href={footballHref(football.id, from)}
  />
)
