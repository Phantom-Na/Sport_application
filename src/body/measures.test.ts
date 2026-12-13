import { evolution, fmtCm, fmtDelta, MEASURES, parseCm } from './measures'

test('neuf mesures, de la tête aux pieds', () =>
  expect(MEASURES.map((m) => m.label)).toEqual(['Cou', 'Épaules', 'Poitrine', 'Bras', 'Avant-bras', 'Taille', 'Hanches', 'Cuisse', 'Mollet']))

test.each([
  ['36,5', 36.5],
  ['82', 82],
  ['10', 10],
  ['250', 250],
  ['  ', undefined],
  ['', undefined],
  ['9,9', 'invalid'],
  ['250,1', 'invalid'],
  ['36,55', 'invalid'],
  ['abc', 'invalid'],
] as const)('parseCm(%j)', (t, r) => expect(parseCm(t)).toBe(r))

test('évolution : première, dernière, écart ; une seule valeur → pas d’écart', () => {
  const rows = evolution([
    { id: 'b', date: '2026-12-20', cm: { bras: 37, taille: 82 } },
    { id: 'a', date: '2026-11-01', cm: { bras: 35.5, cou: 40 } },
  ])
  expect(rows).toEqual([
    { key: 'cou', label: 'Cou', first: 40, last: 40 },
    { key: 'bras', label: 'Bras', first: 35.5, last: 37, delta: 1.5 },
    { key: 'taille', label: 'Taille', first: 82, last: 82 },
  ])
})

test('écart arrondi au dixième', () =>
  expect(evolution([{ id: 'a', date: '2026-01-01', cm: { bras: 35.1 } }, { id: 'b', date: '2026-02-01', cm: { bras: 35.3 } }])[0].delta).toBe(0.2))

test('écart nul : présent et égal à 0', () =>
  expect(evolution([{ id: 'a', date: '2026-01-01', cm: { bras: 36 } }, { id: 'b', date: '2026-02-01', cm: { bras: 36 } }])[0].delta).toBe(0))

test('aucune fiche : aucune ligne', () => expect(evolution([])).toEqual([]))

test.each([
  [1.5, '+1,5 cm'],
  [-2, '−2 cm'],
  [0, '='],
])('fmtDelta(%d)', (d, t) => expect(fmtDelta(d)).toBe(t))

test.each([
  [36.5, '36,5 cm'],
  [82, '82 cm'],
])('fmtCm(%d)', (n, t) => expect(fmtCm(n)).toBe(t))
