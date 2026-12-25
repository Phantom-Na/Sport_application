import { NBSP } from '../lib/text'
import { fmt } from './format'
import { Planet } from './Planet'
import { PLANETS, RANK_XP } from './progress'

/** « Nouvel échelon » (maquette 4), par-dessus l'écran de fin. */
export function NewRank({ rank, xp, onClose }: { rank: number; xp: number; onClose: () => void }) {
  const next = rank + 1 < PLANETS.length ? rank + 1 : undefined
  return (
    <div className="new-rank" role="dialog" aria-modal="true" aria-labelledby="new-rank-title">
      <p className="label" id="new-rank-title">Nouvel échelon !</p>
      <div className="new-rank-planet">
        <Planet name={PLANETS[rank]} size={150} />
      </div>
      <p className="new-rank-name">{PLANETS[rank]}</p>
      <p className="muted">{`Échelon ${rank + 1} sur ${PLANETS.length}`}</p>
      <p className="new-rank-text">
        {`Tu as passé le cap des ${fmt(RANK_XP[rank])}${NBSP}XP.`}
        <br />
        <span className="muted">{next !== undefined ? `Prochain échelon${NBSP}: ${PLANETS[next]}, dans ${fmt(RANK_XP[next] - xp)}${NBSP}XP.` : "C'est l'échelon maximal. Bravo !"}</span>
      </p>
      <div className="new-rank-row" aria-hidden="true">
        {PLANETS.slice(0, rank + 1).map((p, i) => <Planet key={p} name={p} size={12 + i * 2} />)}
      </div>
      <button type="button" className="primary wide" autoFocus onClick={onClose}>Continuer</button>
    </div>
  )
}
