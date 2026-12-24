import { ROUTES } from '../app/router'
import { fmt } from './format'
import { Planet } from './Planet'
import { PLANETS, RANK_XP, rankOf } from './progress'
import { NBSP } from '../lib/text'

/** Avancée vers l'échelon suivant, de 0 à 1 (pleine au Soleil). */
export function rankShare(xp: number): number {
  const rank = rankOf(xp)
  if (rank === RANK_XP.length - 1) return 1
  return (xp - RANK_XP[rank]) / (RANK_XP[rank + 1] - RANK_XP[rank])
}

export function XpBar({ share }: { share: number }) {
  return (
    <span className="xp-bar" aria-hidden="true">
      <i style={{ width: `${Math.round(share * 100)}%` }} />
    </span>
  )
}

/** « 6 100 XP · encore 1 400 XP avant Neptune » ; au Soleil, « Échelon maximal atteint ». */
export function rankProgressText(xp: number): string {
  const rank = rankOf(xp)
  if (rank === RANK_XP.length - 1) return `${fmt(xp)}${NBSP}XP · Échelon maximal atteint`
  return `${fmt(xp)}${NBSP}XP · encore ${fmt(RANK_XP[rank + 1] - xp)}${NBSP}XP avant ${PLANETS[rank + 1]}`
}

/** Carte « Ton échelon » (maquettes 1 et 3) ; avec `link`, elle ouvre le sous-onglet Échelon. */
export function RankCard({ xp, link = false }: { xp: number; link?: boolean }) {
  const rank = rankOf(xp)
  const content = (
    <>
      <span className="rank-row">
        <Planet name={PLANETS[rank]} size={62} />
        <span className="rank-text">
          <span className="label">Ton échelon · {rank + 1} sur {PLANETS.length}</span>
          <strong className="rank-name">{PLANETS[rank]}</strong>
          <XpBar share={rankShare(xp)} />
          <span className="muted small">{rankProgressText(xp)}</span>
        </span>
      </span>
      {link && <span className="rank-link">Voir tous les échelons ›</span>}
    </>
  )
  return link ? (
    <a className="card highlight rank-card" href={`#${ROUTES.rank}`}>
      {content}
    </a>
  ) : (
    <section className="card highlight rank-card">{content}</section>
  )
}
