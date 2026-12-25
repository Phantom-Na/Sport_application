/** Les meilleures marques d'un sport, par sorte de record. */
export type Bests<K extends string> = Partial<Record<K, number>>
/** Un record battu. */
export interface Beaten<K extends string> {
  kind: K
  value: number
  previous: number
}

/** Garde dans `best` le meilleur des deux ; renvoie les records battus (la première marque n'en est pas un).
 *  `lower` : les sortes où le plus petit gagne (un temps, une allure). */
export function improve<K extends string>(best: Bests<K>, marks: Bests<K>, kinds: readonly K[], lower: readonly K[]): Beaten<K>[] {
  return kinds.flatMap((kind) => {
    const value = marks[kind]
    const previous = best[kind]
    if (value === undefined || (previous !== undefined && (lower.includes(kind) ? value >= previous : value <= previous))) return []
    best[kind] = value
    return previous === undefined ? [] : [{ kind, value, previous }]
  })
}

/** Les meilleures marques, et les records battus par chaque sortie ; `outings` de la plus ancienne à la plus récente. */
export function recordsOf<T extends { id: string }, K extends string>(outings: T[], kinds: readonly K[], marksOf: (outing: T) => Bests<K>, lower: readonly K[] = []) {
  const best: Bests<K> = {}
  const beaten = new Map<string, Beaten<K>[]>()
  for (const o of outings) beaten.set(o.id, improve(best, marksOf(o), kinds, lower))
  return { best, beaten }
}
