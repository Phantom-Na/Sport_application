import { ROUTES } from '../app/router'
import { NBSP } from '../lib/text'
import { fmt } from './format'
import type { Climb } from './progress'
import { RANK_NAMES, RankIcon, type Sport } from './ranks'

/** « Hérisson · 3 sur 12 · 1 280 XP » : l'échelon du sport, qui ouvre la liste des douze. */
export const RankLink = ({ sport, climb: { rank, totalXp } }: { sport: Sport; climb: Climb }) => (
  <a className="hub-card run-rank" href={`#${ROUTES.rank}?sport=${sport}`}>
    <RankIcon sport={sport} rank={rank} size={52} />
    <span className="hub-text">
      <strong>Échelon</strong>
      <span>{`${RANK_NAMES[sport][rank]} · ${rank + 1} sur ${RANK_NAMES[sport].length} · ${fmt(totalXp)}${NBSP}XP`}</span>
    </span>
    <span className="hub-chevron" aria-hidden="true">›</span>
  </a>
)
