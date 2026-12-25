import type { Run } from '../db/types'
import { bestOf, lastWeeks, paceOf, runEndedAt, runGains, runProblem, runProgress, runsInOrder, weekBonus, weekMeters } from './runs'
import { run } from './testRuns'

describe('allure et temps sur une distance', () => {
  test('8 km en 43:12 : 5:24 /km, donc 27:00 sur 5 km', () => {
    const r = run(24, 8, 2592)
    expect(paceOf(r)).toBe(324)
    expect(bestOf([r])).toEqual({ '5km': 1620, distance: 8000 })
  })

  test('le meilleur de chaque distance ; 4,99 km ne donne pas de temps sur 5 km', () => {
    expect(bestOf([])).toEqual({})
    expect(bestOf([run(1, 4.99, 1200)])).toEqual({ distance: 4990 })
    expect(bestOf([run(1, 10, 3400), run(2, 5, 1500), run(3, 21.1, 7600)])).toEqual({ '5km': 1500, '10km': 3400, distance: 21100 })
  })
})

describe('XP', () => {
  const gain = (runs: Run[], r: Run) => runGains(runs).get(r.id)!

  test('la première course pose les records sans donner de points', () => {
    const r = run(1, 10, 3400)
    expect(gain([r], r)).toEqual({ runId: r.id, counted: true, weekBonus: false, records: [], xp: 100 })
  })

  test('+10 par record battu, avec l’ancienne valeur', () => {
    const [a, b] = [run(1, 5.2, 1750), run(3, 8, 2592)]
    expect(gain([b, a], b)).toEqual({
      runId: b.id,
      counted: true,
      weekBonus: false,
      records: [
        { kind: '5km', value: 1620, previous: 1683 },
        { kind: 'distance', value: 8000, previous: 5200 },
      ],
      xp: 120,
    })
  })

  test('même distance, même temps à la seconde près : pas de record', () => {
    const [a, b] = [run(1, 5, 1500), run(3, 5.001, 1500)]
    expect(gain([a, b], b).records.map((r) => r.kind)).toEqual(['distance'])
    const [c, d] = [run(1, 5, 1500), run(3, 5, 1500)]
    expect(gain([c, d], d).records).toEqual([])
  })

  test('une course comptée par jour : la première d’au moins 1 km', () => {
    const [short, first, second] = [run(1, 0.5, 200, { time: '07:00' }), run(1, 1, 400, { time: '08:00' }), run(1, 0.9, 400, { time: '18:00' })]
    const third = run(1, 1, 400, { time: '19:00' })
    const all = [third, second, first, short]
    expect([short, first, second, third].map((r) => gain(all, r).counted)).toEqual([false, true, false, false])
    expect(gain(all, third).xp).toBe(0)
  })

  test('bonus une seule fois par semaine, à la course qui atteint l’objectif ; tous les kilomètres comptent', () => {
    const goal = { weeklyGoalKm: 10 }
    const [mon, tue, sun, next] = [run(21, 0.5, 200, goal), run(22, 9.5, 3300, goal), run(27, 10, 3700, goal), run(28, 9, 3400, goal)]
    const all = [mon, tue, sun, next]
    expect(all.map((r) => gain(all, r).weekBonus)).toEqual([false, true, false, false])
    expect(gain(all, tue).xp).toBe(100 + 100 + 10)
    expect(weekBonus(all, '2026-12-23')).toBe(true)
    expect(weekBonus(all, '2026-12-28')).toBe(false)
  })

  test('changer d’objectif ne retire pas un bonus gagné', () => {
    const [a, b] = [run(21, 10, 3700, { weeklyGoalKm: 10 }), run(23, 5, 1900, { weeklyGoalKm: 40 })]
    expect([a, b].map((r) => gain([a, b], r).weekBonus)).toEqual([true, false])
  })

  test('une course ancienne ajoutée après coup : records et bonus recalculés, sans doublon', () => {
    const goal = { weeklyGoalKm: 10 }
    const [tue, thu] = [run(22, 6, 2100, goal), run(24, 6, 2000, goal)]
    expect(gain([tue, thu], thu)).toMatchObject({ weekBonus: true, records: [{ kind: '5km', value: 1667, previous: 1750 }] })
    const mon = run(21, 6, 1900, goal)
    const all = [tue, thu, mon]
    expect(gain(all, tue)).toMatchObject({ weekBonus: true, records: [] })
    expect(gain(all, thu)).toMatchObject({ weekBonus: false, records: [] })
  })
})

describe('échelon de course', () => {
  test('rien au départ', () => {
    expect(runProgress([])).toMatchObject({ totalXp: 0, rank: 0, records: 0 })
  })

  test('l’XP des courses, les records battus et la date de chaque échelon', () => {
    const runs = [run(24, 5, 1700), run(21, 5, 1700), run(23, 6, 2000), run(22, 5, 1700)]
    const p = runProgress(runs)
    expect(p.totalXp).toBe(420)
    expect(p).toMatchObject({ rank: 1, records: 2 })
    expect(p.gains.get(runs[2].id)?.xp).toBe(120)
    // La quatrième course, le 24, fait passer les 400 XP : à son arrivée.
    expect(p.reachedAt[1]).toBe(new Date(2026, 11, 24, 17, 38, 20).toISOString())
    expect(p.reachedAt[2]).toBeNull()
  })
})

describe('semaines', () => {
  const runs = [run(20, 7, 2500), run(21, 5.2, 1750), run(27, 8, 2592), run(28, 3, 1000)]

  test('du lundi au dimanche', () => {
    expect(weekMeters(runs, '2026-12-24')).toBe(13200)
    expect(weekMeters(runs, '2026-12-28')).toBe(3000)
    expect(weekMeters([], '2026-12-28')).toBe(0)
  })

  test('les dernières semaines, de la plus ancienne à celle d’aujourd’hui, vides comprises', () => {
    expect(lastWeeks(runs, '2026-12-29', 4)).toEqual([
      { monday: '2026-12-07', meters: 0 },
      { monday: '2026-12-14', meters: 7000 },
      { monday: '2026-12-21', meters: 13200 },
      { monday: '2026-12-28', meters: 3000 },
    ])
    expect(lastWeeks(runs, '2026-12-29')).toHaveLength(8)
  })
})

test('dans l’ordre des départs ; la fin d’une course du soir passe minuit', () => {
  const [late, early, before] = [run(24, 8, 3600, { time: '23:30' }), run(24, 5, 1800, { time: '07:00' }), run(23, 5, 1800, { time: '20:00' })]
  expect(runsInOrder([late, early, before])).toEqual([before, early, late])
  expect(runEndedAt(late)).toBe(new Date(2026, 11, 25, 0, 30).toISOString())
})

describe('course refusée', () => {
  const now = new Date(2026, 11, 24, 18, 0)
  const input = { date: '2026-12-24', time: '17:10', meters: 8000, seconds: 2592 }
  const PACE = 'Cette allure semble impossible. Vérifie la distance et la durée.'
  test.each([
    ['normale', {}, null],
    ['0,8 km au lieu de 8', { meters: 800 }, PACE],
    ['4 min au lieu de 43', { seconds: 252 }, PACE],
    ['2:00 /km', { seconds: 960 }, null],
    ['30:00 /km', { seconds: 14400 }, null],
    ['300 km', { meters: 300_000, seconds: 108_000 }, null],
    ['301 km', { meters: 301_000, seconds: 108_000 }, 'La distance est limitée à 300 km.'],
    ['demain', { date: '2026-12-25', time: '07:00' }, 'Le départ est dans le futur.'],
    ['dans une minute', { time: '18:01' }, 'Le départ est dans le futur.'],
    ['à l’instant', { time: '18:00' }, null],
  ])('%s', (_, change, expected) => expect(runProblem({ ...input, ...change }, now)).toBe(expected))
})
