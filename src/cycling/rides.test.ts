import type { Ride } from '../db/types'
import { SUMMITS, climbing, rideProblem, rideRecords, speedOf } from './rides'
import { ride } from './testRides'

describe('sommets', () => {
  test('douze, du plus bas au plus haut, 55 855 m en tout', () => {
    expect(SUMMITS).toHaveLength(12)
    const heights = SUMMITS.map((s) => s.height)
    expect(heights).toEqual([...heights].sort((a, b) => a - b))
    expect(heights.reduce((a, b) => a + b)).toBe(55_855)
    expect([SUMMITS[0], SUMMITS[11]]).toEqual([{ name: 'Butte Montmartre', height: 130 }, { name: 'Everest', height: 8849 }])
  })

  test('sans sortie, ou sans dénivelé : au pied du premier', () => {
    const start = { total: 0, reached: 0, here: 0, reachedOn: [], outings: [] }
    expect(climbing([])).toEqual(start)
    expect(climbing([ride(1, 30, 5400)])).toEqual(start)
  })

  test('à 129 m on monte encore ; à 130 m pile, le sommet est gravi', () => {
    expect(climbing([ride(1, 10, 1800, 129)])).toMatchObject({ reached: 0, here: 129 })
    expect(climbing([ride(1, 10, 1800, 130)])).toEqual({ total: 130, reached: 1, here: 0, reachedOn: ['2026-12-01'], outings: [1] })
  })

  test('les mètres en trop passent au sommet suivant, dans l’ordre des départs', () => {
    // Notées dans le désordre : 100 le 2, puis 100 le 4 (Montmartre, reste 70), puis 1 400 le 6 (Puy de Dôme, reste 5).
    const rides = [ride(6, 60, 10_800, 1400), ride(2, 10, 1800, 100), ride(5, 40, 6000), ride(4, 10, 1800, 100)]
    expect(climbing(rides)).toEqual({ total: 1600, reached: 2, here: 5, reachedOn: ['2026-12-04', '2026-12-06'], outings: [2, 2] })
  })

  test('une sortie peut franchir deux sommets', () => {
    expect(climbing([ride(3, 80, 18_000, 2000)])).toEqual({ total: 2000, reached: 2, here: 405, reachedOn: ['2026-12-03', '2026-12-03'], outings: [1, 1] })
  })

  test('tout gravi : pas de treizième sommet, le total continue', () => {
    const rides = Array.from({ length: 12 }, (_, i) => ride(i + 1, 100, 25_200, 5000))
    expect(climbing(rides)).toMatchObject({ total: 60_000, reached: 12, here: 4145 })
    expect(climbing(rides).reachedOn).toHaveLength(12)
  })
})

describe('records', () => {
  test('la première marque n’en est pas un ; la plus rapide compte à partir de 10 km', () => {
    const first = ride(1, 30, 5400, 300) // 20 km/h
    const short = ride(2, 9.9, 1200, 20) // 29,7 km/h, trop courte
    const better = ride(3, 42.5, 6510, 520) // 23,5 km/h
    const flat = ride(4, 20, 3600) // 20 km/h, sans dénivelé
    const { best, beaten } = rideRecords([flat, better, short, first])
    expect(best).toEqual({ distance: 42_500, climb: 520, speed: 23.5 })
    expect(beaten.get(first.id)).toEqual([])
    expect(beaten.get(short.id)).toEqual([])
    expect(beaten.get(flat.id)).toEqual([])
    expect(beaten.get(better.id)).toEqual([
      { kind: 'distance', value: 42_500, previous: 30_000 },
      { kind: 'climb', value: 520, previous: 300 },
      { kind: 'speed', value: 23.5, previous: 20 },
    ])
  })

  test('même vitesse à l’affichage : pas de record', () => {
    const [a, b] = [ride(1, 20, 3600), ride(2, 20, 3599)]
    expect([speedOf(a), speedOf(b)]).toEqual([20, 20])
    expect(rideRecords([a, b]).beaten.get(b.id)).toEqual([])
  })
})

describe('sortie refusée', () => {
  const now = new Date(2026, 11, 24, 18, 0)
  const problem = (r: Ride) => rideProblem(r, now)

  test.each([
    ['ordinaire', ride(24, 42.5, 6510, 520), null],
    ['sans dénivelé', ride(24, 42.5, 6510), null],
    ['un col très raide', ride(24, 10.1, 3600, 1210), null],
    ['520 tapé 5200', ride(24, 42.5, 6510, 5200), 'Ce dénivelé semble impossible. Vérifie la distance et les mètres grimpés.'],
    ['520 tapé 5200 sur 50 km', ride(24, 50, 7680, 5200), 'Ce dénivelé semble impossible. Vérifie la distance et les mètres grimpés.'],
    ['630 tapé 6300 sur 60 km', ride(24, 60, 9600, 6300), 'Ce dénivelé semble impossible. Vérifie la distance et les mètres grimpés.'],
    ['une grosse journée de montagne', ride(24, 180, 28_800, 5000), null],
    ['trop loin', ride(24, 501, 90_000), 'La distance est limitée à 500 km.'],
    ['trop vite', ride(24, 42.5, 1800), 'Cette vitesse semble impossible. Vérifie la distance et la durée.'],
    ['trop lent', ride(24, 4.2, 6510), 'Cette vitesse semble impossible. Vérifie la distance et la durée.'],
    ['dans le futur', ride(24, 42.5, 6510, 520, { time: '18:01' }), 'Le départ est dans le futur.'],
  ])('%s', (_, r, expected) => expect(problem(r)).toBe(expected))
})
