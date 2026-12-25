import { Planet } from './Planet'
import { PLANETS } from './progress'

export type Sport = 'musculation' | 'course'

/** Les échelons de la course à pied, du plus lent au plus rapide. */
const ANIMALS = [
  ['Escargot', '🐌'],
  ['Tortue', '🐢'],
  ['Hérisson', '🦔'],
  ['Poule', '🐔'],
  ['Écureuil', '🐿️'],
  ['Chat', '🐈'],
  ['Renard', '🦊'],
  ['Loup', '🐺'],
  ['Cerf', '🦌'],
  ['Cheval', '🐎'],
  ['Lièvre', '🐇'],
  ['Guépard', '🐆'],
] as const

/** Les 12 échelons de chaque sport, atteints aux mêmes XP (`RANK_XP`). */
export const RANK_NAMES: Record<Sport, readonly string[]> = { musculation: PLANETS, course: ANIMALS.map(([name]) => name) }

/** Dessin d'un échelon : une planète, ou un animal dans son rond vert. `size` : diamètre en pixels. */
export function RankIcon({ sport, rank, size, dim = false }: { sport: Sport; rank: number; size: number; dim?: boolean }) {
  if (sport === 'musculation') return <Planet name={PLANETS[rank]} size={size} dim={dim} />
  const [name, emoji] = ANIMALS[rank]
  return (
    <span className={dim ? 'animal dim' : 'animal'} data-rank={name} style={{ width: size, height: size, fontSize: Math.round(size * 0.58) }} aria-hidden="true">
      {emoji}
    </span>
  )
}
