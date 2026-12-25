import { Crest } from '../football/Crest'
import { Planet } from './Planet'
import { FOOTBALL_RANK_XP, PLANETS, RANK_XP } from './progress'

export type Sport = 'musculation' | 'course' | 'natation' | 'football'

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

/** Les échelons de la natation : des animaux marins, de la crevette à la baleine. */
const SEA_ANIMALS = [
  ['Crevette', '🦐'],
  ['Poisson-clown', '🐠'],
  ['Crabe', '🦀'],
  ['Poisson-globe', '🐡'],
  ['Homard', '🦞'],
  ['Pieuvre', '🐙'],
  ['Manchot', '🐧'],
  ['Tortue de mer', '🐢'],
  ['Phoque', '🦭'],
  ['Dauphin', '🐬'],
  ['Requin', '🦈'],
  ['Baleine', '🐋'],
] as const

/** Les échelons du football : les divisions françaises, et leur écusson. */
const DIVISIONS = [
  ['Départemental 6', 'D6'],
  ['Départemental 5', 'D5'],
  ['Départemental 4', 'D4'],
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

/** Les échelons de chaque sport, du premier au dernier. */
export const RANK_NAMES: Record<Sport, readonly string[]> = {
  musculation: PLANETS,
  course: ANIMALS.map(([name]) => name),
  natation: SEA_ANIMALS.map(([name]) => name),
  football: DIVISIONS.map(([name]) => name),
}

/** L'XP qu'il faut pour chacun d'eux. */
export const levelsOf = (sport: Sport) => (sport === 'football' ? FOOTBALL_RANK_XP : RANK_XP)

/** Le sport d'une adresse (`?sport=`) ; la musculation si elle n'en dit rien. */
export const sportOf = (param: string | null): Sport => (Object.keys(RANK_NAMES) as Sport[]).find((sport) => sport === param) ?? 'musculation'

/** Dessin d'un échelon : une planète, un animal dans son rond, ou un écusson. `size` : diamètre en pixels. */
export function RankIcon({ sport, rank, size, dim = false }: { sport: Sport; rank: number; size: number; dim?: boolean }) {
  if (sport === 'musculation') return <Planet name={PLANETS[rank]} size={size} dim={dim} />
  if (sport === 'football') return <Crest name={DIVISIONS[rank][0]} badge={DIVISIONS[rank][1]} size={size} dim={dim} />
  const [name, emoji] = (sport === 'natation' ? SEA_ANIMALS : ANIMALS)[rank]
  return (
    <span className={dim ? 'animal dim' : 'animal'} data-rank={name} style={{ width: size, height: size, fontSize: Math.round(size * 0.58) }} aria-hidden="true">
      {emoji}
    </span>
  )
}
