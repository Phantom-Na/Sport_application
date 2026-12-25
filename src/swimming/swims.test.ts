import type { Swim } from '../db/types'
import { CROSSINGS, crossing, paceOf100, swimProblem, swimRecords } from './swims'
import { swim } from './testSwims'

test('douze traversées, de la plus courte à la plus longue, 296,1 km en tout', () => {
  expect(CROSSINGS).toHaveLength(12)
  const sizes = CROSSINGS.map((c) => c.meters)
  expect(sizes).toEqual([...sizes].sort((a, b) => a - b))
  expect(sizes.reduce((a, b) => a + b)).toBe(296_100)
})

describe('avancer', () => {
  test('les mètres s’additionnent dans l’ordre des départs, et le surplus passe à la traversée suivante', () => {
    const late = swim(9, 1500, 2000)
    expect(crossing([late, swim(1, 1500, 2000), swim(4, 1200, 1600)])).toEqual({
      total: 4200, reached: 1, here: 1700, reachedOn: ['2026-12-04'], outings: [2],
    })
  })

  test('corriger ou supprimer une séance fait reculer', () => {
    const swims = [swim(1, 1500, 2000), swim(4, 1200, 1600)]
    expect(crossing(swims).reached).toBe(1)
    expect(crossing([swims[0], { ...swims[1], meters: 900 }])).toMatchObject({ reached: 0, here: 2400, reachedOn: [] })
    expect(crossing(swims.slice(0, 1))).toMatchObject({ reached: 0, here: 1500 })
  })

  test('après le lac Léman, le total continue', () => {
    const swims = Array.from({ length: 10 }, (_, i) => swim(i + 1, 30_000, 36_000))
    expect(crossing(swims)).toMatchObject({ total: 300_000, reached: 12, here: 3900 })
  })
})

test('allure aux 100 m, à la seconde', () => {
  expect(paceOf100({ meters: 1800, seconds: 2304 })).toBe(128)
  expect(paceOf100({ meters: 1500, seconds: 1987 })).toBe(132)
})

describe('records', () => {
  test('la plus longue, et l’allure à partir de 400 m', () => {
    const [a, sprint, b] = [swim(1, 1000, 1300), swim(2, 50, 35), swim(3, 1500, 1890)]
    const { best, beaten } = swimRecords([b, sprint, a])
    expect(best).toEqual({ distance: 1500, pace: 126 })
    expect(beaten.get(a.id)).toEqual([])
    expect(beaten.get(sprint.id)).toEqual([])
    expect(beaten.get(b.id)).toEqual([
      { kind: 'distance', value: 1500, previous: 1000 },
      { kind: 'pace', value: 126, previous: 130 },
    ])
  })

  test('la même allure à l’affichage n’est pas un record', () => {
    const [a, b] = [swim(1, 1000, 1300), swim(2, 1000, 1297)]
    expect(swimRecords([a, b]).beaten.get(b.id)).toEqual([])
  })
})

describe('séance refusée', () => {
  const now = new Date(2026, 11, 24, 18)
  const IMPOSSIBLE = 'Cette allure semble impossible. Vérifie la distance et la durée.'
  test.each<[string, Swim, string | null]>([
    ['une séance ordinaire', swim(24, 1800, 2304), null],
    ['un 50 m de champion', swim(24, 50, 21), null],
    ['un débutant qui se repose', swim(24, 200, 1800), null],
    ['une nage de 25 km', swim(24, 25_000, 25_200), null],
    ['1800 tapé 18000', swim(24, 18_000, 2304), IMPOSSIBLE],
    ['1800 tapé 180', swim(24, 180, 2304), IMPOSSIBLE],
    ['1,8 tapé en kilomètres', swim(24, 2, 2304), IMPOSSIBLE],
    ['trop loin', swim(24, 50_001, 60_000), 'La distance est limitée à 50 km.'],
    ['plus tard aujourd’hui', swim(24, 1800, 2304, { time: '19:00' }), 'Le départ est dans le futur.'],
  ])('%s', (_, s, problem) => expect(swimProblem(s, now)).toBe(problem))
})
