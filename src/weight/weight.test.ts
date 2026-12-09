import type { WeighIn } from '../db/types'
import { RHYTHM_MESSAGES, rhythmAdvice, weekStartKey, weeklyAverages } from './weight'

const w = (date: string, kg: number): WeighIn => ({ id: date + kg, date, kg })

test.each([
  ['2026-12-03', '2026-11-30'],
  ['2026-11-30', '2026-11-30'],
  ['2026-12-06', '2026-11-30'],
  ['2027-01-01', '2026-12-28'],
])('weekStartKey(%s)', (d, m) => expect(weekStartKey(d)).toBe(m))

test('moyenne hebdo', () => expect(weeklyAverages([w('2026-11-30', 75), w('2026-12-03', 76)])).toEqual([{ weekStart: '2026-11-30', avgKg: 75.5 }]))
test('moyennes triées par semaine', () =>
  expect(weeklyAverages([w('2026-12-08', 77), w('2026-11-30', 75)]).map((a) => a.weekStart)).toEqual(['2026-11-30', '2026-12-07']))

const weeks = (a: number[]) => a.map((kg, i) => ({ weekStart: ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'][i], avgKg: kg }))
test('moins de 3 semaines → pas d’indication', () => expect(rhythmAdvice(weeks([75, 75.3]))).toBeNull())
test('dans la cible', () => expect(rhythmAdvice(weeks([75, 75.3, 75.6]))?.kind).toBe('on_track'))
test('trop lent', () => expect(rhythmAdvice(weeks([75, 75.05, 75.1]))?.kind).toBe('too_slow'))
test('trop rapide', () => expect(rhythmAdvice(weeks([75, 75.5, 76]))?.kind).toBe('too_fast'))
test('perte de poids → trop lent', () => expect(rhythmAdvice(weeks([75, 74.8, 74.6]))?.kind).toBe('too_slow'))
test('pourcentage calculé', () => expect(rhythmAdvice(weeks([75, 75.3, 75.6]))?.pctPerWeek).toBeCloseTo(0.4))
test('messages', () => {
  expect(RHYTHM_MESSAGES.too_slow).toBe('Prise trop lente : mange 100 à 150 kcal de plus par jour')
  expect(RHYTHM_MESSAGES.too_fast).toBe('Prise trop rapide : mange 100 à 150 kcal de moins par jour')
  expect(RHYTHM_MESSAGES.on_track).toBe('Rythme dans la cible (+0,25 % à +0,5 % par semaine)')
})
