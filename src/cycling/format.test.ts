import { formatClimb, formatRideRecord, formatSpeed, rideHref, weekLine } from './format'
import { ride } from './testRides'

const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')

test('mètres, vitesse et records', () => {
  expect(formatClimb(520)).toBe('520\u00a0m')
  expect(plain(formatClimb(2784))).toBe('2 784 m')
  expect(plain(formatSpeed(ride(1, 42.5, 6510)))).toBe('23,5 km/h')
  expect(plain(formatSpeed(ride(1, 20, 3600)))).toBe('20 km/h')
  expect(['distance', 'climb', 'speed'].map((k, i) => plain(formatRideRecord(k as 'distance', [58_000, 870, 23.5][i])))).toEqual(['58 km', '870 m', '23,5 km/h'])
})

test('ce qui manque pour l’objectif, sans parler d’XP', () => {
  expect(plain(weekLine(61_500, 80))).toBe('Encore 18,5 km pour ton objectif')
  expect(weekLine(80_000, 80)).toBe('Objectif de la semaine atteint')
})

test('lien vers le bilan', () => expect(rideHref('v1', '/aujourdhui?d=2026-12-08')).toBe('#/programme/velo/fin?id=v1&retour=%2Faujourdhui%3Fd%3D2026-12-08'))
