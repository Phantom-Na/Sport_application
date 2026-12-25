import { fmt } from './format'
import { rankOf } from './progress'
import { RANK_NAMES, RankIcon, levelsOf, type Sport } from './ranks'
import { NBSP, keepTogether } from '../lib/text'

/** Avancée vers l'échelon suivant, de 0 à 1 (pleine au dernier échelon). */
export function rankShare(xp: number, sport: Sport): number {
  const levels = levelsOf(sport)
  const rank = rankOf(xp, levels)
  if (rank === levels.length - 1) return 1
  return (xp - levels[rank]) / (levels[rank + 1] - levels[rank])
}

export function XpBar({ share }: { share: number }) {
  return (
    <span className="xp-bar" aria-hidden="true">
      <i style={{ width: `${Math.round(share * 100)}%` }} />
    </span>
  )
}

/** « 6 100 XP · encore 1 400 XP avant Neptune » ; au dernier échelon, « Échelon maximal atteint ». */
export function rankProgressText(xp: number, sport: Sport): string {
  const levels = levelsOf(sport)
  const rank = rankOf(xp, levels)
  if (rank === levels.length - 1) return `${fmt(xp)}${NBSP}XP · Échelon maximal atteint`
  return `${fmt(xp)}${NBSP}XP · encore ${fmt(levels[rank + 1] - xp)}${NBSP}XP avant ${keepTogether(RANK_NAMES[sport][rank + 1])}`
}

/** Carte « Ton échelon » en tête de la liste des échelons. */
export function RankCard({ xp, sport }: { xp: number; sport: Sport }) {
  const levels = levelsOf(sport)
  const rank = rankOf(xp, levels)
  return (
    <section className="card">
      <span className="rank-row">
        <RankIcon sport={sport} rank={rank} size={62} />
        <span className="rank-text">
          <span className="label">Ton échelon · {rank + 1} sur {levels.length}</span>
          <strong className="rank-name">{RANK_NAMES[sport][rank]}</strong>
          <XpBar share={rankShare(xp, sport)} />
          <span className="muted small">{rankProgressText(xp, sport)}</span>
        </span>
      </span>
    </section>
  )
}
