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

const RAW = new Set(['cru', 'crue', 'crus', 'crues', 'sec', 'seche', 'secs', 'seches'])
const COOKED = new Set([
  'cuit', 'cuite', 'cuits', 'cuites', 'bouilli', 'bouillie', 'bouillis', 'bouillies',
  'grille', 'grillee', 'grilles', 'grillees', 'poele', 'poelee', 'poeles', 'poelees',
  'roti', 'rotie', 'rotis', 'roties', 'braise', 'braisee', 'vapeur',
])

// Féculents et légumineuses : l'utilisateur les pèse cuits.
const STARCHES = new Set([
  'riz', 'pates', 'semoule', 'couscous', 'quinoa', 'boulgour', 'ble', 'epeautre', 'orge', 'millet',
  'sarrasin', 'polenta', 'nouille', 'vermicelle', 'lentille', 'pois', 'haricot', 'flageolet', 'feve',
])

/** Pour un féculent : cuit (0), ni cuit ni cru, un plat par exemple (1), cru ou sec (2). Autres aliments : 0. */
function cookedRank(f: Food): number {
  const w = normalizedName(f).split(' ')
  if (!STARCHES.has(w[0]) && !STARCHES.has(w[0].replace(/[sx]$/, ''))) return 0
  if (w.some((x) => COOKED.has(x))) return 0
  return w.some((x) => RAW.has(x)) ? 2 : 1
}

// Sans accents, « pates » sans s donnerait « pate » : le pâté, pas les pâtes.
const NO_SINGULAR = new Set(['pates'])

/** Le mot tel quel et, s'il finit par s ou x, sans cette lettre (« sardines » → « sardine ») ; pas en dessous de 4 lettres (« jus », « pois »). */
function wordForms(t: string): string[] {
  const singular = t.replace(/[sx]$/, '')
  return singular !== t && singular.length >= 4 && !NO_SINGULAR.has(t) ? [t, singular] : [t]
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

  const forms = tokens.map(wordForms)
  const matches = foods.filter((f) => {
    const n = normalizedName(f)
    return forms.every((fs) => fs.some((t) => n.includes(t)))
  })
  const group = (f: Food) => (opts.favorites.has(f.ref) ? 0 : recentRank.has(f.ref) ? 1 : 2)
  // Le nom commence par le premier mot entier, avec ou sans s : « Oeuf cru » pour « oeufs » (0) ; par son début, « Laitue » pour « lait » (1) ; ailleurs (2).
  const startsWith = (f: Food) => {
    const n = normalizedName(f)
    if (forms[0].some((t) => n === t || n.startsWith(t + ' '))) return 0
    return forms[0].some((t) => n.startsWith(t)) ? 1 : 2
  }
  matches.sort(
    (a, b) =>
      group(a) - group(b) ||
      (recentRank.get(a.ref) ?? 0) - (recentRank.get(b.ref) ?? 0) ||
      startsWith(a) - startsWith(b) ||
      cookedRank(a) - cookedRank(b) ||
      a.name.length - b.name.length ||
      a.name.localeCompare(b.name, 'fr'),
  )
  return matches.slice(0, limit)
}
