import { NBSP, keepTogether } from '../lib/text'
import { Celebration } from './Celebration'
import { fmt } from './format'
import { RANK_NAMES, RankIcon, levelsOf, type Sport } from './ranks'

/** « Nouvel échelon » (maquette 4), par-dessus l'écran de fin. */
export function NewRank({ sport, rank, xp, onClose }: { sport: Sport; rank: number; xp: number; onClose: () => void }) {
  const levels = levelsOf(sport)
  const next = rank + 1 < levels.length ? rank + 1 : undefined
  return (
    <Celebration
      title="Nouvel échelon !"
      picture={<RankIcon sport={sport} rank={rank} size={150} />}
      name={keepTogether(RANK_NAMES[sport][rank])}
      place={`Échelon ${rank + 1} sur ${levels.length}`}
      text={`Tu as passé le cap des ${fmt(levels[rank])}${NBSP}XP.`}
      next={next !== undefined ? `Prochain échelon${NBSP}: ${keepTogether(RANK_NAMES[sport][next])}, dans ${fmt(levels[next] - xp)}${NBSP}XP.` : "C'est l'échelon maximal. Bravo !"}
      row={RANK_NAMES[sport].slice(0, rank + 1).map((name, i) => <RankIcon key={name} sport={sport} rank={i} size={sport === 'musculation' ? 12 + i * 2 : 30} />)}
      onClose={onClose}
    />
  )
}
