import { afterEach, expect, test, vi } from 'vitest'
import { lookupProduct, offUrl, parseOffProduct } from './openFoodFacts'

afterEach(() => {
  vi.useRealTimers()
})

const SKYR = {
  product_name: 'Plain skyr',
  product_name_fr: ' Skyr  nature ',
  brands: "Siggi's, Arla",
  nutriments: { 'energy-kcal_100g': 63.4, proteins_100g: 11.04, carbohydrates_100g: 3.96, fat_100g: 0.2 },
  serving_quantity: 150,
  serving_quantity_unit: 'g',
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const online = () => true

test('nom FR, marque ajoutée, valeurs arrondies, portion', () => {
  expect(parseOffProduct(SKYR)).toEqual({
    name: "Skyr nature (Siggi's)",
    per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2, fiber: null, sugars: null, salt: null },
    servingGrams: 150,
  })
})

test('marque déjà dans le nom, kJ seuls, valeurs aberrantes ou en texte, portion en oz', () => {
  const p = parseOffProduct({
    product_name: 'Nutella Ferrero',
    brands: 'ferrero',
    serving_quantity: 1,
    serving_quantity_unit: 'oz',
    nutriments: { 'energy-kj_100g': 2252, proteins_100g: '6.3', carbohydrates_100g: -1, fat_100g: 250 },
  })
  expect(p).toEqual({ name: 'Nutella Ferrero', per100: { kcal: 538, protein: 6.3, carbs: null, fat: null, fiber: null, sugars: null, salt: null }, servingGrams: null })
  expect(parseOffProduct({ nutriments: { energy_100g: 1674 } })?.per100.kcal).toBe(400)
  expect(parseOffProduct({ product_name: 'x'.repeat(120) })?.name).toHaveLength(80)
  expect(parseOffProduct({ brands: 'Marque', nutriments: {} })).toBeNull()
})

test('nom FR vide, kcal aberrantes → kJ, portion en ml ou sans unité, valeurs non finies', () => {
  const p = parseOffProduct({
    product_name_fr: '   ',
    product_name: 'Lait demi-écrémé',
    nutriments: { 'energy-kcal_100g': 950, 'energy-kj_100g': 194, proteins_100g: 'abc', carbohydrates_100g: 4.8, fat_100g: Infinity },
    serving_quantity: '250',
    serving_quantity_unit: 'ml',
  })
  expect(p).toEqual({ name: 'Lait demi-écrémé', per100: { kcal: 46, protein: null, carbs: 4.8, fat: null, fiber: null, sugars: null, salt: null }, servingGrams: 250 })
  expect(parseOffProduct({ product_name: 'Barre', serving_quantity: 40 })?.servingGrams).toBe(40)
  expect(parseOffProduct({ product_name: 'Pack', serving_quantity: 1500, serving_quantity_unit: 'g' })?.servingGrams).toBeNull()
  expect(parseOffProduct(null)).toBeNull()
  expect(parseOffProduct('texte')).toBeNull()
})

test('fibres et sucres au dixième, sel au centième, bornes 0 à 100', () => {
  const p = parseOffProduct({ product_name: 'Muesli', nutriments: { 'energy-kcal_100g': 370, fiber_100g: 6.04, sugars_100g: '12.34', salt_100g: 0.0325 } })
  expect(p?.per100).toMatchObject({ fiber: 6, sugars: 12.3, salt: 0.03 })
  const q = parseOffProduct({ product_name: 'Bizarre', nutriments: { fiber_100g: -2, sugars_100g: 140, salt_100g: 'abc' } })
  expect(q?.per100).toMatchObject({ fiber: null, sugars: null, salt: null })
  expect(parseOffProduct({ brands: 'Marque', nutriments: { fiber_100g: 3 } })).toBeNull()
})

test('classement trouvé, inconnu, pas de connexion, panne', async () => {
  const run = (fetchFn: typeof fetch, isOnline = online) => lookupProduct('3017620422003', { fetchFn, isOnline })
  const reply = (status: number, body: unknown) => vi.fn(async () => jsonResponse(status, body)) as unknown as typeof fetch

  expect(await run(reply(200, { status: 'success', result: { id: 'product_found' }, product: SKYR }))).toEqual({
    kind: 'found',
    prefill: {
      name: "Skyr nature (Siggi's)",
      per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2, fiber: null, sugars: null, salt: null },
      servingGrams: 150,
    },
  })
  expect((await run(reply(200, { status: 'success_with_warnings', result: { id: 'product_found' }, product: SKYR }))).kind).toBe('found')
  expect(await run(reply(404, { status: 'failure', result: { id: 'product_not_found' } }))).toEqual({ kind: 'unknown' })
  expect(await run(reply(200, { status: 'failure', result: { id: 'product_not_found' } }))).toEqual({ kind: 'unknown' })
  expect(await run(reply(200, { status: 'success', result: { id: 'product_found' }, product: { brands: 'X' } }))).toEqual({ kind: 'unknown' })

  const never = vi.fn() as unknown as typeof fetch
  expect(await run(never, () => false)).toEqual({ kind: 'offline' })
  expect(never).not.toHaveBeenCalled()

  const rejects = vi.fn(async () => { throw new TypeError('Failed to fetch') }) as unknown as typeof fetch
  expect(await run(rejects)).toEqual({ kind: 'offline' })

  expect(await run(reply(429, {}))).toEqual({ kind: 'down' })
  expect(await run(reply(503, {}))).toEqual({ kind: 'down' })
  expect(await run(reply(403, {}))).toEqual({ kind: 'down' })
  const unreadable = vi.fn(async () => new Response('<html>', { status: 200 })) as unknown as typeof fetch
  expect(await run(unreadable)).toEqual({ kind: 'down' })
})

test('délai de 8 s dépassé → panne', async () => {
  vi.useFakeTimers()
  const fetchFn = vi.fn(
    (_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal!.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      }),
  ) as unknown as typeof fetch
  const pending = lookupProduct('3017620422003', { fetchFn, isOnline: online })
  let settled = false
  void pending.then(() => { settled = true })
  await vi.advanceTimersByTimeAsync(7999)
  expect(settled).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(await pending).toEqual({ kind: 'down' })
})

test('réponse lente mais sous le délai : trouvée', async () => {
  vi.useFakeTimers()
  const fetchFn = vi.fn(
    () => new Promise<Response>((resolve) => {
      setTimeout(() => resolve(jsonResponse(200, { status: 'success', result: { id: 'product_found' }, product: SKYR })), 7000)
    }),
  ) as unknown as typeof fetch
  const pending = lookupProduct('3017620422003', { fetchFn, isOnline: online })
  await vi.advanceTimersByTimeAsync(7000)
  expect((await pending).kind).toBe('found')
})

test('requête : adresse exacte, sans cookie, sans référent, sans en-tête', async () => {
  expect(offUrl('3017620422003')).toBe(
    'https://world.openfoodfacts.org/api/v3/product/3017620422003?fields=product_name,product_name_fr,brands,nutriments,serving_quantity,serving_quantity_unit',
  )
  const fetchFn = vi.fn(async () => jsonResponse(404, {})) as unknown as typeof fetch
  await lookupProduct('3017620422003', { fetchFn, isOnline: online })
  expect(fetchFn).toHaveBeenCalledTimes(1)
  const [url, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit]
  expect(url).toBe(offUrl('3017620422003'))
  expect(init).toEqual({ credentials: 'omit', referrerPolicy: 'no-referrer', signal: expect.any(AbortSignal) })
  expect(init).not.toHaveProperty('headers')
})
