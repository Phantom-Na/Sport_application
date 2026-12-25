import { Crest } from '../football/Crest'
import { NBSP } from '../lib/text'
import { Planet } from './Planet'
import { PLANETS } from './progress'

export type Sport = 'musculation' | 'course' | 'football'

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

/** Les échelons du football : les divisions françaises, et leur écusson. */
const DIVISIONS = [
  ['Départemental 3', 'D3'],
  ['Départemental 2', 'D2'],
  ['Départemental 1', 'D1'],
  ['Régional 3', 'R3'],
  ['Régional 2', 'R2'],
  ['Régional 1', 'R1'],
  ['National 2', 'N2'],
  ['National 1', 'N1'],
  ['Ligue 3', 'L3'],
  ['Ligue 2', 'L2'],
  ['Ligue 1', 'L1'],
  ['Ligue des champions', ''],
] as const

/** Les 12 échelons de chaque sport, atteints aux mêmes XP (`RANK_XP`). */
export const RANK_NAMES: Record<Sport, readonly string[]> = {
  musculation: PLANETS,
  course: ANIMALS.map(([name]) => name),
  football: DIVISIONS.map(([name]) => name),
}

/** Le nom d'un échelon dans une phrase : « Régional 2 » ne se coupe pas avant son chiffre. */
export const rankInText = (sport: Sport, rank: number) => RANK_NAMES[sport][rank].replace(/ (?=\d)/, NBSP)

/** Dessin d'un échelon : une planète, un animal dans son rond vert, ou un écusson. `size` : diamètre en pixels. */
export function RankIcon({ sport, rank, size, dim = false }: { sport: Sport; rank: number; size: number; dim?: boolean }) {
  if (sport === 'musculation') return <Planet name={PLANETS[rank]} size={size} dim={dim} />
  if (sport === 'football') return <Crest name={DIVISIONS[rank][0]} badge={DIVISIONS[rank][1]} size={size} dim={dim} />
  const [name, emoji] = ANIMALS[rank]
  return (
    <span className={dim ? 'animal dim' : 'animal'} data-rank={name} style={{ width: size, height: size, fontSize: Math.round(size * 0.58) }} aria-hidden="true">
      {emoji}
    </span>
  )
}
