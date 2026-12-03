import type { FoodRef } from '../db/types'
import type { Food } from './types'

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const cache = new WeakMap<Food, string>()
function normalizedName(f: Food): string {
  let n = cache.get(f)
  if (n === undefined) {
    n = normalizeText(f.name)
    cache.set(f, n)
  }
  return n
}

export function searchFoods(
  query: string,
  foods: Food[],
  opts: { favorites: Set<FoodRef>; recents: FoodRef[]; limit?: number },
): Food[] {
  const limit = opts.limit ?? 50
  const recentRank = new Map(opts.recents.map((r, i) => [r, i]))
  const tokens = normalizeText(query).split(' ').filter(Boolean)

  if (tokens.length === 0) {
    const byRef = new Map(foods.map((f) => [f.ref, f]))
    const favs = foods.filter((f) => opts.favorites.has(f.ref)).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
    const recents = opts.recents.filter((r) => !opts.favorites.has(r)).map((r) => byRef.get(r)).filter((f): f is Food => !!f)
    return [...favs, ...recents].slice(0, limit)
  }

  const matches = foods.filter((f) => {
    const n = normalizedName(f)
    return tokens.every((t) => n.includes(t))
  })
  const group = (f: Food) => (opts.favorites.has(f.ref) ? 0 : recentRank.has(f.ref) ? 1 : 2)
  const startsWith = (f: Food) => (normalizedName(f).startsWith(tokens[0]) ? 0 : 1)
  matches.sort(
    (a, b) =>
      group(a) - group(b) ||
      (recentRank.get(a.ref) ?? 0) - (recentRank.get(b.ref) ?? 0) ||
      startsWith(a) - startsWith(b) ||
      a.name.length - b.name.length ||
      a.name.localeCompare(b.name, 'fr'),
  )
  return matches.slice(0, limit)
}
