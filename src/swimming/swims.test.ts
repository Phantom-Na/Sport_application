import type { Swim } from '../db/types'
import { bestSwims, paceOf100, swimGains, swimProblem, swimProgress, swimWeekBonus } from './swims'
import { swim } from './testSwims'

describe('expérience', () => {
  const gain = (swims: Swim[], s: Swim) => swimGains(swims).get(s.id)!

  test('100 XP par séance, 10 par record battu, 100 pour l’objectif de la semaine', () => {
    const [a, b, c] = [swim(8, 1000, 1300), swim(10, 1500, 1890), swim(11, 600, 800)]
    const swims = [c, a, b]
    expect(gain(swims, a)).toEqual({ counted: true, weekBonus: false, records: [], xp: 100 })
    expect(gain(swims, b)).toEqual({
      counted: true, weekBonus: false, xp: 120,
      records: [{ kind: 'distance', value: 1500, previous: 1000 }, { kind: 'pace', value: 126, previous: 130 }],
    })
    // 3 100 m dans la semaine, pour un objectif de 3 km.
    expect(gain(swims, c)).toMatchObject({ weekBonus: true, xp: 200 })
    expect(swimProgress(swims)).toMatchObject({ totalXp: 420, rank: 1, records: 2 })
    expect(swimProgress(swims).reachedAt[1]).toBe(new Date(2026, 11, 11, 12, 15).toISOString())
  })

  test('deux séances le même jour : 100 XP une seule fois, mais les mètres et les records comptent', () => {
    const [morning, evening] = [swim(8, 1400, 1890, { time: '08:00' }), swim(8, 1600, 2160, { time: '18:00' })]
    expect(gain([morning, evening], evening)).toMatchObject({ counted: false, weekBonus: true, xp: 110 })
  })

  test('à partir de 200 m', () => {
    expect(gain([swim(8, 199, 260, { id: 'x' })], swim(8, 199, 260, { id: 'x' })).xp).toBe(0)
    expect(gain([swim(8, 200, 260, { id: 'x' })], swim(8, 200, 260, { id: 'x' })).xp).toBe(100)
  })

  test('corriger ou supprimer une séance fait redescendre', () => {
    const swims = [8, 9, 14, 15].map((day) => swim(day, 1000, 1300))
    expect(swimProgress(swims).rank).toBe(1)
    expect(swimProgress([...swims.slice(0, 3), { ...swims[3], meters: 150, seconds: 195 }]).rank).toBe(0)
    expect(swimProgress(swims.slice(1)).rank).toBe(0)
  })

  test('le bonus de la semaine d’un jour donné', () => {
    const swims = [swim(8, 3000, 3900)]
    expect(['2026-12-13', '2026-12-14'].map((day) => swimWeekBonus(swims, day))).toEqual([true, false])
  })
})

test('allure aux 100 m, à la seconde', () => {
  expect(paceOf100({ meters: 1800, seconds: 2304 })).toBe(128)
  expect(paceOf100({ meters: 1500, seconds: 1987 })).toBe(132)
})

test('records : la plus longue, et l’allure à partir de 400 m', () => {
  const [a, sprint, b, same] = [swim(1, 1000, 1300), swim(2, 50, 35), swim(3, 1500, 1890), swim(4, 1000, 1258)]
  const swims = [same, b, sprint, a]
  expect(bestSwims(swims)).toEqual({ distance: 1500, pace: 126 })
  // Un sprint de 50 m ne compte pas, et la même allure à l'affichage n'est pas un record.
  expect([a, sprint, same].map((s) => swimGains(swims).get(s.id)!.records)).toEqual([[], [], []])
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
