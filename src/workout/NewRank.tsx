import { NBSP } from '../lib/text'
import { fmt } from './format'
import { RANK_XP } from './progress'
import { RANK_NAMES, RankIcon, type Sport } from './ranks'

/** « Nouvel échelon » (maquette 4), par-dessus l'écran de fin. */
export function NewRank({ sport, rank, xp, onClose }: { sport: Sport; rank: number; xp: number; onClose: () => void }) {
  const next = rank + 1 < RANK_XP.length ? rank + 1 : undefined
  return (
    <div className="new-rank" role="dialog" aria-modal="true" aria-labelledby="new-rank-title">
      <p className="label" id="new-rank-title">Nouvel échelon !</p>
      <div className="new-rank-planet">
        <RankIcon sport={sport} rank={rank} size={150} />
      </div>
      <p className="new-rank-name">{RANK_NAMES[sport][rank]}</p>
      <p className="muted">{`Échelon ${rank + 1} sur ${RANK_XP.length}`}</p>
      <p className="new-rank-text">
        {`Tu as passé le cap des ${fmt(RANK_XP[rank])}${NBSP}XP.`}
        <br />
        <span className="muted">{next !== undefined ? `Prochain échelon${NBSP}: ${RANK_NAMES[sport][next]}, dans ${fmt(RANK_XP[next] - xp)}${NBSP}XP.` : "C'est l'échelon maximal. Bravo !"}</span>
      </p>
      <div className="new-rank-row" aria-hidden="true">
        {RANK_NAMES[sport].slice(0, rank + 1).map((name, i) => <RankIcon key={name} sport={sport} rank={i} size={sport === 'course' ? 30 : 12 + i * 2} />)}
      </div>
      <button type="button" className="primary wide" autoFocus onClick={onClose}>Continuer</button>
    </div>
  )
}
