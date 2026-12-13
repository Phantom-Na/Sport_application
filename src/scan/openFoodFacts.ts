// Recherche d'un produit sur Open Food Facts : la seule requête réseau de l'appli, lancée par un scan.
// Une requête, sans en-tête ajouté, sans cookie, sans référent ; 8 s au plus.

export interface OffPrefill {
  name: string
  per100: {
    kcal: number | null
    protein: number | null
    carbs: number | null
    fat: number | null
    fiber?: number | null
    sugars?: number | null
    salt?: number | null
  }
  servingGrams: number | null
}

export type LookupResult =
  | { kind: 'found'; prefill: OffPrefill }
  | { kind: 'unknown' }
  | { kind: 'offline' }
  | { kind: 'down' }

const FIELDS = 'product_name,product_name_fr,brands,nutriments,serving_quantity,serving_quantity_unit'
const KJ_PER_KCAL = 4.184
const MAX_NAME = 80

export function offUrl(code: string): string {
  return `https://world.openfoodfacts.org/api/v3/product/${code}?fields=${FIELDS}`
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Nombre ou texte numérique fini, sinon null. */
function toNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v.trim())
    return Number.isFinite(n) ? n : null
  }
  return null
}

function inRange(n: number | null, max: number): number | null {
  return n !== null && n >= 0 && n <= max ? n : null
}

const tenth = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10)
const hundredth = (n: number | null) => (n === null ? null : Math.round(n * 100) / 100)

function cleanText(v: unknown): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''
}

function productName(p: Record<string, unknown>): string {
  let name = cleanText(p.product_name_fr) || cleanText(p.product_name)
  const brand = cleanText(cleanText(p.brands).split(',')[0])
  if (name && brand && !name.toLowerCase().includes(brand.toLowerCase())) name = `${name} (${brand})`
  return name.slice(0, MAX_NAME).trimEnd()
}

function kcalOf(n: Record<string, unknown>): number | null {
  // Première valeur utilisable : kcal, puis kJ convertis, puis « energy » (en kJ).
  const candidates = [
    toNumber(n['energy-kcal_100g']),
    ...[n['energy-kj_100g'], n.energy_100g].map((v) => {
      const kj = toNumber(v)
      return kj === null ? null : kj / KJ_PER_KCAL
    }),
  ]
  for (const c of candidates) {
    const ok = inRange(c, 900)
    if (ok !== null) return Math.round(ok)
  }
  return null
}

function servingOf(p: Record<string, unknown>): number | null {
  const unit = cleanText(p.serving_quantity_unit).toLowerCase()
  if (unit !== '' && unit !== 'g' && unit !== 'ml') return null
  const q = toNumber(p.serving_quantity)
  return q !== null && q >= 1 && q <= 1000 ? tenth(q) : null
}

/** Valeurs utiles d'un produit Open Food Facts, ou null s'il n'a ni nom ni valeur utilisable. */
export function parseOffProduct(product: unknown): OffPrefill | null {
  if (!isRecord(product)) return null
  const n = isRecord(product.nutriments) ? product.nutriments : {}
  const per100 = {
    kcal: kcalOf(n),
    protein: tenth(inRange(toNumber(n.proteins_100g), 100)),
    carbs: tenth(inRange(toNumber(n.carbohydrates_100g), 100)),
    fat: tenth(inRange(toNumber(n.fat_100g), 100)),
    fiber: tenth(inRange(toNumber(n.fiber_100g), 100)),
    sugars: tenth(inRange(toNumber(n.sugars_100g), 100)),
    salt: hundredth(inRange(toNumber(n.salt_100g), 100)),
  }
  const name = productName(product)
  // Fibres, sucres ou sel seuls ne suffisent pas à reconnaître un produit.
  const hasValue = [per100.kcal, per100.protein, per100.carbs, per100.fat].some((v) => v !== null)
  if (!name && !hasValue) return null
  return { name, per100, servingGrams: servingOf(product) }
}

export async function lookupProduct(
  code: string,
  opts: { fetchFn?: typeof fetch; timeoutMs?: number; isOnline?: () => boolean } = {},
): Promise<LookupResult> {
  const fetchFn = opts.fetchFn ?? ((input, init) => fetch(input, init))
  const timeoutMs = opts.timeoutMs ?? 8000
  const isOnline = opts.isOnline ?? (() => typeof navigator === 'undefined' || navigator.onLine !== false)
  if (!isOnline()) return { kind: 'offline' }

  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  try {
    let response: Response
    try {
      response = await fetchFn(offUrl(code), {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      })
    } catch {
      return timedOut ? { kind: 'down' } : { kind: 'offline' }
    }
    if (response.status === 404) return { kind: 'unknown' }
    if (response.status !== 200) return { kind: 'down' }
    let body: unknown
    try {
      body = await response.json()
    } catch {
      return { kind: 'down' }
    }
    if (!isRecord(body)) return { kind: 'down' }
    const result = isRecord(body.result) ? body.result : {}
    if (result.id === 'product_not_found') return { kind: 'unknown' }
    if (body.status !== 'success' && body.status !== 'success_with_warnings') return { kind: 'down' }
    const prefill = parseOffProduct(body.product)
    return prefill ? { kind: 'found', prefill } : { kind: 'unknown' }
  } finally {
    clearTimeout(timer)
  }
}
